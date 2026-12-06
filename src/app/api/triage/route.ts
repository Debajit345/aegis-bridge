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

const MAX_TEXT_LENGTH = 20000;
const MAX_FILES_COUNT = 8;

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

    const headerKey = req.headers.get("x-gemini-api-key")?.trim();
    const envKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
    const apiKey = headerKey || envKey || "";

    const defaultModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : defaultModel;

    const uploadedFiles = formData.getAll("files").filter((f): f is File => f instanceof File);
    if (uploadedFiles.length > MAX_FILES_COUNT) {
      return NextResponse.json(
        { error: `Maximum ${MAX_FILES_COUNT} attachments allowed per request.` },
        { status: 400 }
      );
    }
    const attachments: MultimodalAttachment[] = [];

    for (const file of uploadedFiles) {
      if (file.size === 0) continue;
      if (file.size > 12 * 1024 * 1024) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds 12 MB limit.` },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const mimeType = file.type || "application/octet-stream";

      // Convert SVG synthetic docs or text files cleanly: Gemini inlineData prefers PNG/JPEG/PDF/audio
      if (mimeType === "image/svg+xml" || mimeType.startsWith("text/")) {
        const textContent = buffer.toString("utf-8");
        attachments.push({
          name: file.name,
          mimeType: "text/plain",
          base64Data: Buffer.from(textContent, "utf-8").toString("base64"),
          kind: "document",
        });
      } else {
        attachments.push({
          name: file.name,
          mimeType,
          base64Data: buffer.toString("base64"),
          kind: classifyMimeKind(mimeType),
        });
      }
    }

    if (!messyText.trim() && !contextNotes.trim() && attachments.length === 0 && !scenarioId) {
      return NextResponse.json(
        { error: "Provide voice, photos/documents, or messy text before running triage." },
        { status: 400 }
      );
    }

    let extraction: TriageExtraction;
    let mode: "gemini_live" | "demo_fallback" = "gemini_live";
    let modelUsed = model;
    const warnings: string[] = [];

    if (apiKey) {
      try {
        extraction = await runGeminiExtraction({
          apiKey,
          model,
          messyText,
          contextNotes,
          locationHint,
          attachments,
        });
      } catch (geminiErr) {
        const scenario = getDemoScenarioById(scenarioId);
        if (scenario) {
          mode = "demo_fallback";
          modelUsed = `${model} (fallback-after-error)`;
          extraction = scenario.fallbackExtraction;
          warnings.push(
            `Gemini live call failed (${geminiErr instanceof Error ? geminiErr.message : "unknown error"}); fell back to verified scenario baseline.`
          );
        } else {
          return NextResponse.json(
            {
              error: `Gemini extraction failed: ${
                geminiErr instanceof Error ? geminiErr.message : "Unknown error"
              }`,
            },
            { status: 502 }
          );
        }
      }
    } else {
      const scenario = getDemoScenarioById(scenarioId);
      if (!scenario) {
        return NextResponse.json(
          {
            error:
              "No GEMINI_API_KEY configured on server or supplied via UI key button. Add a Gemini API key or load one of the 3 built-in demo scenarios.",
          },
          { status: 401 }
        );
      }
      mode = "demo_fallback";
      modelUsed = "demo-deterministic-baseline";
      extraction = scenario.fallbackExtraction;
      warnings.push(
        "Running in Demo Fallback Mode (no GEMINI_API_KEY provided). Weather & OpenStreetMap grounding remain live."
      );
    }

    // Resolve coordinates (Browser GPS -> Nominatim Geocode -> Demo default coords)
    let coordinates: GroundingContext["coordinates"] = null;
    const queryToGeocode = extraction.locationQuery || locationHint;
    let resolvedLocationName: string | null = locationHint || extraction.locationQuery;

    const parsedLat = latRaw ? Number(latRaw) : NaN;
    const parsedLon = lonRaw ? Number(lonRaw) : NaN;
    if (Number.isFinite(parsedLat) && Number.isFinite(parsedLon)) {
      coordinates = {
        latitude: parsedLat,
        longitude: parsedLon,
        source: "browser_gps",
      };
    } else if (queryToGeocode) {
      const geocoded = await geocodeLocationQuery(queryToGeocode);
      if (geocoded) {
        coordinates = {
          latitude: geocoded.latitude,
          longitude: geocoded.longitude,
          source: "nominatim_geocode",
        };
        resolvedLocationName = geocoded.displayName;
      } else {
        const scenario = getDemoScenarioById(scenarioId);
        if (scenario) {
          coordinates = {
            latitude: scenario.defaultCoords.latitude,
            longitude: scenario.defaultCoords.longitude,
            source: "nominatim_geocode",
          };
          resolvedLocationName = scenario.defaultLocationQuery;
        }
      }
    }

    // Live external grounding in parallel
    let weather = null;
    let facilities: GroundingContext["facilities"] = [];

    if (coordinates) {
      const [weatherRes, facilitiesRes] = await Promise.all([
        fetchLiveWeather(coordinates.latitude, coordinates.longitude),
        fetchNearbyFacilities(
          coordinates.latitude,
          coordinates.longitude,
          extraction.domain
        ),
      ]);
      weather = weatherRes.weather;
      facilities = facilitiesRes.facilities;
      if (weatherRes.warning) warnings.push(weatherRes.warning);
      if (facilitiesRes.warning) warnings.push(facilitiesRes.warning);
    } else {
      warnings.push("No GPS or geocodable location found; skipped live weather & nearby facility lookup.");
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
      capDispatchPayload: buildCapDispatchPayload(
        requestId,
        extraction,
        verification,
        grounding
      ),
    });

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      {
        error: `Unexpected triage error: ${err instanceof Error ? err.message : "Internal error"}`,
      },
      { status: 500 }
    );
  }
}
