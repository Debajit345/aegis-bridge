"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { memo, useState } from "react";
import { formatSourceLabel, VERIFICATION_STATUS_META } from "@/lib/presentation";
import { VerifiedFact } from "@/lib/schemas";

interface EvidenceDrawerProps {
  facts: VerifiedFact[];
  warnings: string[];
}

export const EvidenceDrawer = memo(function EvidenceDrawer({
  facts,
  warnings,
}: EvidenceDrawerProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-4 sm:p-5 no-print">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="text-xs font-semibold text-stone-800">
          How we verified every detail ({facts.length} facts checked)
        </span>
        {expanded ? (
          <ChevronDown className="h-4 w-4 text-stone-500" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-4 w-4 text-stone-500" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="mt-3 flex flex-col gap-2">
          {facts.map((fact) => {
            const meta = VERIFICATION_STATUS_META[fact.verificationStatus];
            return (
              <div
                key={fact.id}
                className="rounded-2xl border border-stone-200 bg-stone-50/60 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-stone-900">{fact.claim}</span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.toneClass}`}
                  >
                    {meta.shortLabel} ({Math.round(fact.confidence * 100)}%)
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                  <span className="rounded-full bg-white px-2 py-0.5 text-stone-700 ring-1 ring-stone-200">
                    {formatSourceLabel(fact.sourceRef)}
                  </span>
                  {fact.verificationNote && <span>{fact.verificationNote}</span>}
                </div>
              </div>
            );
          })}

          {warnings.length > 0 && (
            <div className="mt-1 rounded-2xl border border-stone-200 bg-stone-50 p-3 text-[11px] text-stone-600">
              <strong className="text-stone-800">System Notes: </strong>
              {warnings.join(" • ")}
            </div>
          )}
        </div>
      )}
    </section>
  );
});
