"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { copyTextSafe } from "@/lib/media-utils";
import { URGENCY_META } from "@/lib/presentation";
import { VerifiedBridgeResponse } from "@/lib/schemas";
import { AlertDispatchTab } from "./bridges/AlertDispatchTab";
import { EmergencyCardTab } from "./bridges/EmergencyCardTab";
import { NearbyHelpTab } from "./bridges/NearbyHelpTab";

interface SystemBridgesPanelProps {
  result: VerifiedBridgeResponse;
  confirmedActionIds: string[];
  conflictsAcknowledged: boolean;
}

type BridgeTab = "handoff" | "grounding" | "dispatch";

export function SystemBridgesPanel({
  result,
  confirmedActionIds,
  conflictsAcknowledged,
}: SystemBridgesPanelProps) {
  const [activeTab, setActiveTab] = useState<BridgeTab>("handoff");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (!ok) return;
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
  }, []);

  const sosText = useMemo(() => {
    const { extraction, grounding } = result;
    return [
      `[EMERGENCY HELP NEEDED — ${URGENCY_META[extraction.urgency].label}]`,
      extraction.headline,
      extraction.medical.allergies.length
        ? `ALLERGIES: ${extraction.medical.allergies.join(", ")}`
        : null,
      grounding.coordinates
        ? `Location: https://maps.google.com/?q=${grounding.coordinates.latitude},${grounding.coordinates.longitude}`
        : grounding.resolvedLocationName
          ? `Location: ${grounding.resolvedLocationName}`
          : null,
      `Details: ${extraction.humanIntent}`,
    ]
      .filter(Boolean)
      .join("\n");
  }, [result]);

  return (
    <section
      aria-labelledby="bridges-heading"
      className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 print-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest text-stone-400">
            Step 03 — Take Action &amp; Share
          </span>
          <h3 id="bridges-heading" className="mt-1 font-serif text-2xl text-stone-950">
            Ready-to-use help &amp; handoff tools
          </h3>
        </div>

        <div
          role="tablist"
          aria-label="Action bridge tools"
          className="flex rounded-full border border-stone-200 bg-stone-100 p-1 text-xs"
        >
          <button
            type="button"
            role="tab"
            id="tab-handoff"
            aria-selected={activeTab === "handoff"}
            aria-controls="panel-handoff"
            onClick={() => setActiveTab("handoff")}
            className={`rounded-full px-3.5 py-1.5 font-medium transition ${
              activeTab === "handoff"
                ? "bg-stone-950 text-white shadow-sm"
                : "text-stone-600 hover:text-stone-950"
            }`}
          >
            Emergency Card
          </button>
          <button
            type="button"
            role="tab"
            id="tab-grounding"
            aria-selected={activeTab === "grounding"}
            aria-controls="panel-grounding"
            onClick={() => setActiveTab("grounding")}
            className={`rounded-full px-3.5 py-1.5 font-medium transition ${
              activeTab === "grounding"
                ? "bg-stone-950 text-white shadow-sm"
                : "text-stone-600 hover:text-stone-950"
            }`}
          >
            Nearby Help ({result.grounding.facilities.length})
          </button>
          <button
            type="button"
            role="tab"
            id="tab-dispatch"
            aria-selected={activeTab === "dispatch"}
            aria-controls="panel-dispatch"
            onClick={() => setActiveTab("dispatch")}
            className={`rounded-full px-3.5 py-1.5 font-medium transition ${
              activeTab === "dispatch"
                ? "bg-stone-950 text-white shadow-sm"
                : "text-stone-600 hover:text-stone-950"
            }`}
          >
            Call &amp; Send Alert
          </button>
        </div>
      </div>

      {activeTab === "handoff" && (
        <EmergencyCardTab
          result={result}
          sosText={sosText}
          copiedKey={copiedKey}
          onCopy={handleCopy}
        />
      )}

      {activeTab === "grounding" && (
        <NearbyHelpTab
          grounding={result.grounding}
          blockedRoutes={result.extraction.hazards.blockedRoutes}
        />
      )}

      {activeTab === "dispatch" && (
        <AlertDispatchTab
          result={result}
          sosText={sosText}
          confirmedActionIds={confirmedActionIds}
          conflictsAcknowledged={conflictsAcknowledged}
        />
      )}
    </section>
  );
}
