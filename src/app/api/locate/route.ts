import { NextRequest, NextResponse } from "next/server";
import { geocodeLocationQuery } from "@/lib/grounding/facilities";
import { fetchJsonWithTimeout } from "@/lib/http";

export const runtime = "nodejs";

interface IpWhoResponse {
  success?: boolean;
  city?: string;
  region?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  message?: string;
}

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

  const res = await fetchJsonWithTimeout<IpWhoResponse>(ipEndpoint, {}, 4000);
  if (!res.ok) {
    return NextResponse.json(
      { error: `Location fallback unavailable (${res.error}).` },
      { status: 502 }
    );
  }

  const data = res.data;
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
}
