import { NextRequest, NextResponse } from "next/server";
import { geocodeLocationQuery } from "@/lib/grounding/facilities";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();

  if (q) {
    const geocoded = await geocodeLocationQuery(q);
    if (geocoded) {
      return NextResponse.json({
        latitude: geocoded.latitude,
        longitude: geocoded.longitude,
        label: geocoded.displayName,
        source: "nominatim_geocode",
      });
    }
  }

  // Fallback: approximate IP geolocation (helpful on desktop Chromium where browser GPS lacks Google Location API)
  const forwardedFor = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const isLocalIp =
    !forwardedFor ||
    forwardedFor === "127.0.0.1" ||
    forwardedFor === "::1" ||
    forwardedFor.startsWith("192.168.") ||
    forwardedFor.startsWith("10.");

  const ipEndpoint = isLocalIp
    ? "https://ipwho.is/"
    : `https://ipwho.is/${encodeURIComponent(forwardedFor)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(ipEndpoint, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json(
        { error: "Location lookup service returned an error." },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      success?: boolean;
      city?: string;
      region?: string;
      country?: string;
      latitude?: number;
      longitude?: number;
      message?: string;
    };

    if (!data.success || data.latitude === undefined || data.longitude === undefined) {
      return NextResponse.json(
        { error: data.message || "Could not determine approximate location from IP." },
        { status: 404 }
      );
    }

    const label = [data.city, data.region, data.country].filter(Boolean).join(", ");
    return NextResponse.json({
      latitude: data.latitude,
      longitude: data.longitude,
      label: label || "Approximate IP Location",
      source: "ip_approx",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: `Location fallback failed: ${err instanceof Error ? err.message : "Network error"}`,
      },
      { status: 502 }
    );
  }
}
