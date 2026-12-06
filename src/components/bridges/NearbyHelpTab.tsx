"use client";

import { CloudRain, Compass, ExternalLink, MapPin } from "lucide-react";
import { memo } from "react";
import { FACILITY_KIND_LABELS } from "@/lib/presentation";
import { GroundingContext } from "@/lib/schemas";

interface NearbyHelpTabProps {
  grounding: GroundingContext;
  blockedRoutes: string[];
}

export const NearbyHelpTab = memo(function NearbyHelpTab({
  grounding,
  blockedRoutes,
}: NearbyHelpTabProps) {
  return (
    <div
      role="tabpanel"
      id="panel-grounding"
      aria-labelledby="tab-grounding"
      className="mt-5 flex flex-col gap-4"
    >
      {grounding.weather ? (
        <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-800">
              <CloudRain className="h-4 w-4 text-stone-600" aria-hidden="true" />
              <span>Live Weather — {grounding.resolvedLocationName ?? "Detected Area"}</span>
            </div>
            <span className="text-xs text-stone-500">{grounding.weather.conditionLabel}</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-xl border border-stone-200 bg-white p-2.5">
              <span className="text-stone-500">Temperature</span>
              <p className="mt-0.5 font-semibold text-stone-950">
                {grounding.weather.temperatureC} °C
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-2.5">
              <span className="text-stone-500">Rainfall</span>
              <p className="mt-0.5 font-semibold text-stone-950">
                {grounding.weather.precipitationMm} mm/h
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-2.5">
              <span className="text-stone-500">Wind / Gust</span>
              <p className="mt-0.5 font-semibold text-stone-950">
                {grounding.weather.windKmh}
                {grounding.weather.windGustKmh ? ` / ${grounding.weather.windGustKmh}` : ""} km/h
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-600">
          Add a city name or click Detect Location to load live local weather and nearby help.
        </div>
      )}

      {blockedRoutes.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <strong>Roads or areas to avoid: </strong>
          {blockedRoutes.join(" • ")}
        </div>
      )}

      <div>
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-stone-700">
          <MapPin className="h-4 w-4 text-stone-600" aria-hidden="true" />
          <span>Closest Real Hospitals, Pharmacies &amp; Emergency Centers</span>
        </div>
        {grounding.facilities.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {grounding.facilities.map((fac) => (
              <div
                key={fac.id}
                className="flex flex-col justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50/50 p-3.5 text-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-stone-950">{fac.name}</p>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700">
                      {fac.distanceKm} km
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    {FACILITY_KIND_LABELS[fac.kind] ?? fac.kind}
                  </p>
                  {fac.address && (
                    <p className="mt-1 text-[11px] text-stone-600">{fac.address}</p>
                  )}
                  {fac.phone && (
                    <p className="mt-0.5 font-mono text-[11px] text-stone-700">
                      Tel: {fac.phone}
                    </p>
                  )}
                </div>
                <a
                  href={fac.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-stone-900 underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900"
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Directions
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-600">
            No nearby facilities found yet for this location.
          </p>
        )}
      </div>
    </div>
  );
});
