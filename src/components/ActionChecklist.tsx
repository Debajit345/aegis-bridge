"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { memo } from "react";
import {
  formatSourceLabel,
  TARGET_SYSTEM_LABELS,
  VERIFICATION_STATUS_META,
} from "@/lib/presentation";
import { VerifiedAction } from "@/lib/schemas";

interface ActionChecklistProps {
  actions: VerifiedAction[];
  confirmedIds: string[];
  onToggleConfirm: (id: string) => void;
}

export const ActionChecklist = memo(function ActionChecklist({
  actions,
  confirmedIds,
  onToggleConfirm,
}: ActionChecklistProps) {
  return (
    <section
      aria-labelledby="action-plan-heading"
      className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 print-card"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest text-stone-400">
            Step 02 — Recommended Actions
          </span>
          <h3 id="action-plan-heading" className="mt-1 font-serif text-2xl text-stone-950">
            What to do right now
          </h3>
        </div>
        <span className="text-xs font-medium text-stone-500">
          {confirmedIds.length} of {actions.length} confirmed
        </span>
      </div>

      <ol className="mt-4 flex flex-col gap-3">
        {actions.length === 0 && (
          <li className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-600">
            No specific action steps were generated. Add more details or contact local emergency services if this is urgent.
          </li>
        )}
        {actions.map((action) => {
          const isConfirmed = confirmedIds.includes(action.id);
          const statusMeta = VERIFICATION_STATUS_META[action.verificationStatus];
          const systemLabel = TARGET_SYSTEM_LABELS[action.targetSystem] ?? action.targetSystem;

          return (
            <li
              key={action.id}
              className={`rounded-2xl border p-4 transition ${
                isConfirmed
                  ? "border-emerald-300 bg-emerald-50/40"
                  : action.verificationStatus === "CONFLICT_FLAGGED"
                    ? "border-red-200 bg-stone-50/40"
                    : "border-stone-200 bg-stone-50/50"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-900 text-xs font-semibold text-white">
                    {action.priority}
                  </span>
                  <h4 className="text-sm font-semibold leading-snug text-stone-950">
                    {action.title}
                  </h4>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.toneClass}`}
                >
                  {statusMeta.shortLabel}
                </span>
              </div>

              <p className="mt-2 pl-9 text-xs leading-relaxed text-stone-700">
                {action.instruction}
              </p>

              {action.conflictNotes.length > 0 && (
                <div className="ml-9 mt-2.5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{action.conflictNotes.join(" • ")}</span>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-3 pl-9">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-stone-200/70 px-2.5 py-0.5 text-[11px] font-medium text-stone-700">
                    {systemLabel}
                  </span>
                  {action.sourceRefs.map((ref) => (
                    <span
                      key={ref}
                      className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500"
                    >
                      {formatSourceLabel(ref)}
                    </span>
                  ))}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-800 transition hover:border-stone-500 no-print">
                  <input
                    type="checkbox"
                    checked={isConfirmed}
                    onChange={() => onToggleConfirm(action.id)}
                    className="h-3.5 w-3.5 accent-stone-900"
                  />
                  {isConfirmed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Confirmed
                    </span>
                  ) : (
                    <span>{action.requiresHumanConfirm ? "Confirm step" : "Mark done"}</span>
                  )}
                </label>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
});
