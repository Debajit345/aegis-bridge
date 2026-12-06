import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  buildCapDispatchPayload,
  buildCompactQrPayload,
  buildFhirBundle,
} from "@/lib/bridges/fhir-export";
import { getDemoScenarioById } from "@/lib/demo-scenarios";
import { MultimodalAttachment, runGeminiExtraction } from "@/lib/gemini/client";
import { fetchNearbyFacilities, geocodeLocationQuery } from "@/lib/grounding/facilities";
import { fetchLiveWeather } from "@/lib/grounding/weather";
import { GroundingContext, TriageExtraction, VerifiedBridgeResponseSchema } from "@/lib/schemas";
import { verifyTriageResult } from "@/lib/verify-engine";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_TEXT_LENGTH = 20000;
const MAX_FILES_COUNT = 8;
const MAX_FILE_BYTES = 12 * 1024 * 1024;

const ALLOWED_MODELS = new Set([
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-pro-latest",
  "gemini-flash-latest",
]);

function classifyMimeKind(mimeType: string): MultimodalAttachment["kind"] {
  if (mimeType.startsWith("audio/")) return "audio";
  if (mimeType.startsWith("image/")) return "image";
  return "document";
}

async function parseUploadedAttachments(
  files: File[]
): Promise<{ ok: true; attachments: MultimodalAttachment[] } | { ok: false; error: string }> {
  if (files.length > MAX_FILES_COUNT) {
    return { ok: false, error: `Maximum ${MAX_FILES_COUNT} attachments allowed per request.` };
  }

  const attachments: MultimodalAttachment[] = [];
  for (const file of files) {
    if (file.size === 0) continue;
    if (file.size > MAX_FILE_BYTES) {
      return { ok: false, error: `File "${file.name}" exceeds 12 MB limit.` };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "application/octet-stream";

    if (mimeType === "image/svg+xml" || mimeType.startsWith("text/")) {
      attachments.push({
        name: file.name,
        mimeType: "text/plain",
        kind: "document",
        textContent: buffer.toString("utf-8").slice(0, MAX_TEXT_LENGTH),
      });
    } else {
      attachments.push({
        name: file.name,
        mimeType,
        kind: classifyMimeKind(mimeType),
        base64Data: buffer.toString("base64"),
      });
    }
  }
  return { ok: true, attachments };
}

async function extractTriageData(params: {
  apiKey: string;
  model: string;
  scenarioId: string | null;
  messyText: string;
  contextNotes: string;
  locationHint: string | null;
  attachments: MultimodalAttachment[];
}): Promise<
  | {
      ok: true;
      extraction: TriageExtraction;
      mode: "gemini_live" | "demo_fallback";
      modelUsed: string;
      warnings: string[];
    }
  | { ok: false; status: number; error: string }
> {
  const warnings: string[] = [];

  if (!params.apiKey) {
    const scenario = getDemoScenarioById(params.scenarioId);
    if (!scenario) {
      return {
        ok: false,
        status: 401,
        error:
          "No GEMINI_API_KEY configured on server or supplied via UI key button. Add a Gemini API key or load one of the 3 built-in demo scenarios.",
      };
    }
    warnings.push(
      "Running in Demo Fallback Mode (no GEMINI_API_KEY provided). Weather & OpenStreetMap grounding remain live."
    );
    return {
      ok: true,
      extraction: scenario.fallbackExtraction,
      mode: "demo_fallback",
      modelUsed: "demo-deterministic-baseline",
      warnings,
    };
  }

  try {
    const extraction = await runGeminiExtraction({
      apiKey: params.apiKey,
      model: params.model,
      messyText: params.messyText,
      contextNotes: params.contextNotes,
      locationHint: params.locationHint,
      attachments: params.attachments,
    });
    return {
      ok: true,
      extraction,
      mode: "gemini_live",
      modelUsed: params.model,
      warnings,
    };
  } catch (err) {
    const scenario = getDemoScenarioById(params.scenarioId);
    if (!scenario) {
      return {
        ok: false,
        status: 502,
        error: `Gemini extraction failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
    warnings.push(
      `Gemini live call failed (${err instanceof Error ? err.message : "unknown error"}); fell back to verified scenario baseline.`
    );
    return {
      ok: true,
      extraction: scenario.fallbackExtraction,
      mode: "demo_fallback",
      modelUsed: `${params.model} (fallback-after-error)`,
      warnings,
    };
  }
}

async function resolveCoordinates(params: {
  latRaw?: string;
  lonRaw?: string;
  locationQuery: string | null;
  locationHint: string | null;
  scenarioId: string | null;
  prefetchedHintGeo?: Awaited<ReturnType<typeof geocodeLocationQuery>>;
}): Promise<{
  coordinates: GroundingContext["coordinates"];
  resolvedLocationName: string | null;
}> {
  const parsedLat = params.latRaw ? Number(params.latRaw) : NaN;
  const parsedLon = params.lonRaw ? Number(params.lonRaw) : NaN;
  const baseName = params.locationHint || params.locationQuery;

  if (Number.isFinite(parsedLat) && Number.isFinite(parsedLon)) {
    return {
      coordinates: { latitude: parsedLat, longitude: parsedLon, source: "browser_gps" },
      resolvedLocationName: baseName,
    };
  }

  if (params.prefetchedHintGeo) {
    return {
      coordinates: {
        latitude: params.prefetchedHintGeo.latitude,
        longitude: params.prefetchedHintGeo.longitude,
        source: "nominatim_geocode",
      },
      resolvedLocationName: params.prefetchedHintGeo.displayName,
    };
  }

  const query = params.locationQuery || params.locationHint;
  if (query) {
    const geocoded = await geocodeLocationQuery(query);
    if (geocoded) {
      return {
        coordinates: {
          latitude: geocoded.latitude,
          longitude: geocoded.longitude,
          source: "nominatim_geocode",
        },
        resolvedLocationName: geocoded.displayName,
      };
    }
  }

  const scenario = getDemoScenarioById(params.scenarioId);
  if (scenario) {
    return {
      coordinates: {
        latitude: scenario.defaultCoords.latitude,
        longitude: scenario.defaultCoords.longitude,
        source: "nominatim_geocode",
      },
      resolvedLocationName: scenario.defaultLocationQuery,
    };
  }

  return { coordinates: null, resolvedLocationName: baseName };
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const messyText = String(formData.get("messyText") ?? "").slice(0, MAX_TEXT_LENGTH);
    const contextNotes = String(formData.get("contextNotes") ?? "").slice(0, MAX_TEXT_LENGTH);
    const scenarioId = formData.get("demoScenarioId")?.toString() ?? null;
    const requestedModel = formData.get("model")?.toString() ?? "";
    const latRaw = formData.get("latitude")?.toString();
    const lonRaw = formData.get("longitude")?.toString();
    const locationHint = formData.get("locationHint")?.toString()?.slice(0, 300) ?? null;

    const parsedFiles = await parseUploadedAttachments(
      formData.getAll("files").filter((f): f is File => f instanceof File)
    );
    if (!parsedFiles.ok) {
      return NextResponse.json({ error: parsedFiles.error }, { status: 400 });
    }
    const { attachments } = parsedFiles;

    if (!messyText.trim() && !contextNotes.trim() && attachments.length === 0 && !scenarioId) {
      return NextResponse.json(
        { error: "Provide voice, photos/documents, or messy text before running triage." },
        { status: 400 }
      );
    }

    const headerKey = req.headers.get("x-gemini-api-key")?.trim();
    const envKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
    const apiKey = headerKey || envKey || "";
    const defaultModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : defaultModel;

    // Overlap known-coordinate weather/geocode lookups directly with Gemini inference
    const parsedLat = latRaw ? Number(latRaw) : NaN;
    const parsedLon = lonRaw ? Number(lonRaw) : NaN;
    const hasExplicitCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLon);

    const earlyWeatherPromise = hasExplicitCoords
      ? fetchLiveWeather(parsedLat, parsedLon)
      : Promise.resolve(null);
    const earlyGeocodePromise =
      !hasExplicitCoords && locationHint?.trim()
        ? geocodeLocationQuery(locationHint.trim())
        : Promise.resolve(null);

    const [extractionResult, earlyWeather, earlyGeocode] = await Promise.all([
      extractTriageData({
        apiKey,
        model,
        scenarioId,
        messyText,
        contextNotes,
        locationHint,
        attachments,
      }),
      earlyWeatherPromise,
      earlyGeocodePromise,
    ]);

    if (!extractionResult.ok) {
      return NextResponse.json(
        { error: extractionResult.error },
        { status: extractionResult.status }
      );
    }

    const { extraction, mode, modelUsed, warnings } = extractionResult;
    const { coordinates, resolvedLocationName } = await resolveCoordinates({
      latRaw,
      lonRaw,
      locationQuery: extraction.locationQuery,
      locationHint,
      scenarioId,
      prefetchedHintGeo: earlyGeocode,
    });

    let weather = earlyWeather?.weather ?? null;
    if (earlyWeather?.warning) warnings.push(earlyWeather.warning);

    let facilities: GroundingContext["facilities"] = [];
    if (coordinates) {
      const [weatherRes, facilitiesRes] = await Promise.all([
        weather
          ? Promise.resolve({ weather, warning: null })
          : fetchLiveWeather(coordinates.latitude, coordinates.longitude),
        fetchNearbyFacilities(coordinates.latitude, coordinates.longitude, extraction.domain),
      ]);
      weather = weatherRes.weather;
      facilities = facilitiesRes.facilities;
      if (weatherRes.warning && !earlyWeather?.warning) warnings.push(weatherRes.warning);
      if (facilitiesRes.warning) warnings.push(facilitiesRes.warning);
    } else {
      warnings.push(
        "No GPS or geocodable location found; skipped live weather & nearby facility lookup."
      );
    }

    const grounding: GroundingContext = {
      coordinates,
      resolvedLocationName,
      weather,
      facilities,
      warnings,
    };

    const { verification, verifiedActions } = verifyTriageResult(extraction, grounding);
    const requestId = randomUUID().slice(0, 8).toUpperCase();

    const payload = VerifiedBridgeResponseSchema.parse({
      requestId,
      mode,
      modelUsed,
      processedAt: new Date().toISOString(),
      extraction,
      verification,
      verifiedActions,
      grounding,
      fhirBundle: buildFhirBundle(requestId, extraction, verification),
      qrPayload: buildCompactQrPayload(extraction, verification, grounding),
      capDispatchPayload: buildCapDispatchPayload(requestId, extraction, verification, grounding),
    });

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { error: `Unexpected triage error: ${err instanceof Error ? err.message : "Internal error"}` },
      { status: 500 }
    );
  }
}
