import { Domain, NearbyFacility } from "../schemas";

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function geocodeLocationQuery(query: string): Promise<{
  latitude: number;
  longitude: number;
  displayName: string;
} | null> {
  if (!query.trim()) return null;
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "AegisBridge-Hack2skill/1.0 (societal-safety-bridge)",
      },
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const results = (await res.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;
    if (!results.length) return null;

    return {
      latitude: Number(results[0].lat),
      longitude: Number(results[0].lon),
      displayName: results[0].display_name,
    };
  } catch {
    return null;
  }
}

function mapOsmKind(amenity: string | undefined): NearbyFacility["kind"] {
  if (amenity === "hospital") return "hospital";
  if (amenity === "clinic" || amenity === "doctors") return "clinic";
  if (amenity === "pharmacy") return "pharmacy";
  if (amenity === "fire_station") return "fire_station";
  if (amenity === "police") return "police";
  return "shelter";
}

async function queryOverpassFacilities(
  latitude: number,
  longitude: number,
  amenities: string[]
): Promise<NearbyFacility[]> {
  const regex = amenities.join("|");
  const overpassQuery = `[out:json][timeout:4];nwr["amenity"~"^(${regex})$"](around:6000,${latitude},${longitude});out center 16;`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4200);
  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "AegisBridge-Hack2skill/1.0",
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const payload = (await res.json()) as {
      elements?: Array<{
        id: number;
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const seen = new Set<string>();
    const facilities: NearbyFacility[] = [];

    for (const el of payload.elements ?? []) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      const name = el.tags?.name?.trim();
      if (lat === undefined || lon === undefined || !name) continue;
      if (seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());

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
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function queryNominatimBoundedFacilities(
  latitude: number,
  longitude: number,
  domain: Domain
): Promise<NearbyFacility[]> {
  const delta = 0.065; // ~7 km bounding box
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

  const responses = await Promise.all(
    queries.map(async ({ q, kind }) => {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", q);
      url.searchParams.set("format", "json");
      url.searchParams.set("limit", "6");
      url.searchParams.set("viewbox", viewbox);
      url.searchParams.set("bounded", "1");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(url.toString(), {
          signal: controller.signal,
          headers: {
            "User-Agent": "AegisBridge-Hack2skill/1.0",
          },
          cache: "no-store",
        });
        clearTimeout(timer);
        if (!res.ok) return [];
        const rows = (await res.json()) as Array<{
          place_id: number;
          lat: string;
          lon: string;
          name?: string;
          display_name: string;
          type?: string;
        }>;
        return rows.map((row) => {
          const lat = Number(row.lat);
          const lon = Number(row.lon);
          const displayName = row.name?.trim() || row.display_name.split(",")[0].trim();
          const addressSnippet = row.display_name
            .split(",")
            .slice(1, 4)
            .map((s) => s.trim())
            .filter(Boolean)
            .join(", ");

          return {
            id: `nom-${row.place_id}`,
            name: displayName,
            kind: row.type ? mapOsmKind(row.type) : kind,
            latitude: lat,
            longitude: lon,
            distanceKm: Number(haversineKm(latitude, longitude, lat, lon).toFixed(2)),
            address: addressSnippet || null,
            phone: null,
            mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
          } satisfies NearbyFacility;
        });
      } catch {
        clearTimeout(timer);
        return [];
      }
    })
  );

  const merged: NearbyFacility[] = [];
  const seen = new Set<string>();
  for (const list of responses) {
    for (const item of list) {
      const key = item.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export async function fetchNearbyFacilities(
  latitude: number,
  longitude: number,
  domain: Domain
): Promise<{ facilities: NearbyFacility[]; warning: string | null }> {
  const amenities =
    domain === "medical_triage"
      ? ["hospital", "clinic", "pharmacy"]
      : ["hospital", "fire_station", "police", "shelter", "community_centre"];

  let facilities = await queryOverpassFacilities(latitude, longitude, amenities);
  if (facilities.length === 0) {
    facilities = await queryNominatimBoundedFacilities(latitude, longitude, domain);
  }

  facilities.sort((a, b) => a.distanceKm - b.distanceKm);
  return {
    facilities: facilities.slice(0, 8),
    warning:
      facilities.length === 0
        ? "No named emergency facilities returned within ~7 km from OpenStreetMap."
        : null,
  };
}
