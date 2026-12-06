"use client";

import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from "lucide-react";
import { memo } from "react";
import {
  DOMAIN_LABELS,
  formatSourceLabel,
  URGENCY_META,
} from "@/lib/presentation";
import { VerifiedBridgeResponse } from "@/lib/schemas";

interface VerificationBannerProps {
  result: VerifiedBridgeResponse;
  conflictsAcknowledged: boolean;
  onToggleAcknowledgeConflicts: (val: boolean) => void;
}

export const VerificationBanner = memo(function VerificationBanner({
  result,
  conflictsAcknowledged,
  onToggleAcknowledgeConflicts,
}: VerificationBannerProps) {
  const { extraction, verification, mode } = result;
  const urgencyMeta = URGENCY_META[extraction.urgency];
  const domainLabel = DOMAIN_LABELS[extraction.domain] ?? extraction.domain;

  const criticalAlerts = verification.alerts.filter((a) => a.severity === "CRITICAL");
  const warningAlerts = verification.alerts.filter((a) => a.severity !== "CRITICAL");

  return (
    <section
      aria-labelledby="summary-heading"
      className="flex flex-col gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 print-card"
    >
      {/* Top Status Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${urgencyMeta.toneClass}`}
          >
            {urgencyMeta.label}
          </span>
          <span className="rounded-full border border-stone-200 bg-stone-50 px-3 py-0.5 text-xs font-medium text-stone-700">
            {domainLabel}
          </span>
          <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] text-stone-500">
            {mode === "gemini_live" ? "Live Gemini AI" : "Demo Example + Live Data"}
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
          <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Clarity Score: {verification.trustScore}/100
        </span>
      </div>

      {/* Plain-English Summary */}
      <div>
        <h2 id="summary-heading" className="font-serif text-2xl leading-snug text-stone-950 sm:text-3xl">
          {extraction.headline}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">{extraction.humanIntent}</p>
      </div>

      {/* Minimal 3-Number Bar */}
      <div className="grid grid-cols-3 divide-x divide-stone-200 rounded-2xl border border-stone-200 bg-stone-50/70 py-3 text-center">
        <div>
          <p className="text-xl font-semibold text-stone-950">{verification.verifiedFactsCount}</p>
          <p className="text-[11px] text-stone-500">Verified Details</p>
        </div>
        <div>
          <p
            className={`text-xl font-semibold ${
              verification.conflictsCount > 0 ? "text-red-600" : "text-stone-950"
            }`}
          >
            {verification.conflictsCount}
          </p>
          <p className="text-[11px] text-stone-500">Dangers Found</p>
        </div>
        <div>
          <p className="text-xl font-semibold text-stone-950">{verification.humanConfirmCount}</p>
          <p className="text-[11px] text-stone-500">Need Your Check</p>
        </div>
      </div>

      {/* Critical Safety Conflicts */}
      {criticalAlerts.length > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50/80 p-4"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Critical Safety Warnings — Read Before Acting</span>
          </div>

          {criticalAlerts.map((alert) => (
            <div key={alert.id} className="rounded-xl border border-red-200/80 bg-white p-3 text-xs">
              <p className="font-semibold text-red-800">{alert.title}</p>
              <p className="mt-1 leading-relaxed text-stone-700">{alert.description}</p>
              {alert.relatedSources.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {alert.relatedSources.map((src) => (
                    <span
                      key={src}
                      className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-stone-600"
                    >
                      Source: {formatSourceLabel(src)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-900 no-print">
            <input
              type="checkbox"
              checked={conflictsAcknowledged}
              onChange={(e) => onToggleAcknowledgeConflicts(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 accent-red-600"
            />
            <span>I have read these warnings and will share them with responders.</span>
          </label>
        </div>
      )}

      {/* Secondary Warnings */}
      {warningAlerts.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
          {warningAlerts.map((alert) => (
            <div key={alert.id} className="flex items-start gap-2 text-xs text-amber-900">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <span className="font-semibold">{alert.title}: </span>
                <span className="text-amber-800">{alert.description}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {verification.alerts.length === 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>No medication clashes, allergy risks, or conflicting records detected.</span>
        </div>
      )}
    </section>
  );
});
