import { TtlCache } from "../cache";
import { fetchJsonWithTimeout } from "../http";
import { Domain, NearbyFacility } from "../schemas";

interface GeocodedLocation {
  latitude: number;
  longitude: number;
  displayName: string;
}

const USER_AGENT = "AegisBridge-Hack2skill/1.0 (societal-safety-bridge)";

const geocodeCache = new TtlCache<GeocodedLocation>({
  ttlMs: 30 * 60 * 1000,
  maxEntries: 200,
});

const facilitiesCache = new TtlCache<NearbyFacility[]>({
  ttlMs: 5 * 60 * 1000,
  maxEntries: 200,
});

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function mapOsmKind(amenity: string | undefined): NearbyFacility["kind"] {
  if (amenity === "hospital") return "hospital";
  if (amenity === "clinic" || amenity === "doctors") return "clinic";
  if (amenity === "pharmacy") return "pharmacy";
  if (amenity === "fire_station") return "fire_station";
  if (amenity === "police") return "police";
  return "shelter";
}

function deduplicateAndSort(
  items: NearbyFacility[],
  limit = 8
): NearbyFacility[] {
  const seen = new Set<string>();
  const unique: NearbyFacility[] = [];
  for (const item of items) {
    const key = item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  unique.sort((a, b) => a.distanceKm - b.distanceKm);
  return unique.slice(0, limit);
}

export async function geocodeLocationQuery(
  query: string
): Promise<GeocodedLocation | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const cacheKey = trimmed.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", trimmed);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");

  const res = await fetchJsonWithTimeout<
    Array<{ lat: string; lon: string; display_name: string }>
  >(url.toString(), { headers: { "User-Agent": USER_AGENT } }, 4000);

  if (!res.ok || !res.data.length) return null;

  const result: GeocodedLocation = {
    latitude: Number(res.data[0].lat),
    longitude: Number(res.data[0].lon),
    displayName: res.data[0].display_name,
  };
  geocodeCache.set(cacheKey, result);
  return result;
}

async function queryOverpassFacilities(
  latitude: number,
  longitude: number,
  amenities: string[]
): Promise<NearbyFacility[]> {
  const regex = amenities.join("|");
  const overpassQuery = `[out:json][timeout:3];nwr["amenity"~"^(${regex})$"](around:6000,${latitude},${longitude});out center 16;`;

  const res = await fetchJsonWithTimeout<{
    elements?: Array<{
      id: number;
      type: string;
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
      tags?: Record<string, string>;
    }>;
  }>(
    "https://overpass-api.de/api/interpreter",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": USER_AGENT,
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
    },
    2600
  );

  if (!res.ok) return [];

  const facilities: NearbyFacility[] = [];
  for (const el of res.data.elements ?? []) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    const name = el.tags?.name?.trim();
    if (lat === undefined || lon === undefined || !name) continue;

    const addressParts = [
      el.tags?.["addr:street"],
      el.tags?.["addr:suburb"],
      el.tags?.["addr:city"],
    ].filter(Boolean);

    facilities.push({
      id: `${el.type}-${el.id}`,
      name,
      kind: mapOsmKind(el.tags?.amenity),
      latitude: lat,
      longitude: lon,
      distanceKm: Number(haversineKm(latitude, longitude, lat, lon).toFixed(2)),
      address: addressParts.length ? addressParts.join(", ") : null,
      phone: el.tags?.phone ?? el.tags?.["contact:phone"] ?? null,
      mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
    });
  }
  return facilities;
}

async function queryNominatimBoundedFacilities(
  latitude: number,
  longitude: number,
  domain: Domain
): Promise<NearbyFacility[]> {
  const delta = 0.065;
  const viewbox = `${(longitude - delta).toFixed(4)},${(latitude + delta).toFixed(4)},${(
    longitude + delta
  ).toFixed(4)},${(latitude - delta).toFixed(4)}`;

  const queries =
    domain === "medical_triage"
      ? [
          { q: "hospital", kind: "hospital" as const },
          { q: "pharmacy", kind: "pharmacy" as const },
        ]
      : [
          { q: "hospital", kind: "hospital" as const },
          { q: "fire station", kind: "fire_station" as const },
          { q: "police", kind: "police" as const },
        ];

  const batches = await Promise.all(
    queries.map(async ({ q, kind }) => {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", q);
      url.searchParams.set("format", "json");
      url.searchParams.set("limit", "6");
      url.searchParams.set("viewbox", viewbox);
      url.searchParams.set("bounded", "1");

      const res = await fetchJsonWithTimeout<
        Array<{
          place_id: number;
          lat: string;
          lon: string;
          name?: string;
          display_name: string;
          type?: string;
        }>
      >(url.toString(), { headers: { "User-Agent": USER_AGENT } }, 3500);

      if (!res.ok) return [];
      return res.data.map((row) => {
        const lat = Number(row.lat);
        const lon = Number(row.lon);
        const name = row.name?.trim() || row.display_name.split(",")[0].trim();
        const addressSnippet = row.display_name
          .split(",")
          .slice(1, 4)
          .map((s) => s.trim())
          .filter(Boolean)
          .join(", ");

        return {
          id: `nom-${row.place_id}`,
          name,
          kind: row.type ? mapOsmKind(row.type) : kind,
          latitude: lat,
          longitude: lon,
          distanceKm: Number(haversineKm(latitude, longitude, lat, lon).toFixed(2)),
          address: addressSnippet || null,
          phone: null,
          mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
        } satisfies NearbyFacility;
      });
    })
  );

  return batches.flat();
}

export async function fetchNearbyFacilities(
  latitude: number,
  longitude: number,
  domain: Domain
): Promise<{ facilities: NearbyFacility[]; warning: string | null }> {
  const cacheKey = `${domain}:${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  const cached = facilitiesCache.get(cacheKey);
  if (cached) {
    return { facilities: cached, warning: null };
  }

  const amenities =
    domain === "medical_triage"
      ? ["hospital", "clinic", "pharmacy"]
      : ["hospital", "fire_station", "police", "shelter", "community_centre"];

  // Query Overpass and Nominatim concurrently so a slow Overpass mirror never adds sequential latency
  const [overpassHits, nominatimHits] = await Promise.all([
    queryOverpassFacilities(latitude, longitude, amenities),
    queryNominatimBoundedFacilities(latitude, longitude, domain),
  ]);

  const facilities = deduplicateAndSort(
    overpassHits.length > 0 ? [...overpassHits, ...nominatimHits] : nominatimHits,
    8
  );

  if (facilities.length > 0) {
    facilitiesCache.set(cacheKey, facilities);
  }

  return {
    facilities,
    warning:
      facilities.length === 0
        ? "No named emergency facilities returned within ~7 km from OpenStreetMap."
        : null,
  };
}
