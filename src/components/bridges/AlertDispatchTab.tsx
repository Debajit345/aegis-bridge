"use client";

import { MessageSquareShare, PhoneCall, Send, ShieldAlert } from "lucide-react";
import { memo, useState } from "react";
import { sanitizePhoneHref } from "@/lib/presentation";
import { VerifiedBridgeResponse } from "@/lib/schemas";

interface DispatchReceipt {
  dispatchId: string;
  status: string;
  transmittedAt: string;
  summary: string;
  echoedProtocol: string;
}

interface AlertDispatchTabProps {
  result: VerifiedBridgeResponse;
  sosText: string;
  confirmedActionIds: string[];
  conflictsAcknowledged: boolean;
}

export const AlertDispatchTab = memo(function AlertDispatchTab({
  result,
  sosText,
  confirmedActionIds,
  conflictsAcknowledged,
}: AlertDispatchTabProps) {
  const [dispatching, setDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [dispatchReceipt, setDispatchReceipt] = useState<DispatchReceipt | null>(null);

  const { extraction, verification, fhirBundle, capDispatchPayload } = result;
  const requiredConfirmIds = result.verifiedActions
    .filter((a) => a.requiresHumanConfirm)
    .map((a) => a.id);
  const hasCriticalConflicts = verification.alerts.some((a) => a.severity === "CRITICAL");
  const emergencyHref = sanitizePhoneHref(extraction.recommendedEmergencyNumber);

  const triggerDispatch = async (channel: "CAD_CAP_WEBHOOK" | "ER_FHIR_HANDOFF") => {
    setDispatching(true);
    setDispatchError(null);
    try {
      const res = await fetch("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: result.requestId,
          channel,
          confirmedActionIds,
          requiredConfirmationIds: requiredConfirmIds,
          humanAcknowledgedConflicts: conflictsAcknowledged,
          hasCriticalConflicts,
          payload: channel === "CAD_CAP_WEBHOOK" ? capDispatchPayload : fhirBundle,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDispatchError(json.error || "Please confirm the flagged safety steps first.");
      } else {
        setDispatchReceipt(json as DispatchReceipt);
      }
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : "Network error while sending alert.");
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div
      role="tabpanel"
      id="panel-dispatch"
      aria-labelledby="tab-dispatch"
      className="mt-5 flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <a
          href={emergencyHref}
          className="flex items-center justify-center gap-2 rounded-full bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-red-700"
        >
          <PhoneCall className="h-4 w-4" aria-hidden="true" />
          Call {extraction.recommendedEmergencyNumber}
        </a>
        <a
          href={`sms:?body=${encodeURIComponent(sosText)}`}
          className="flex items-center justify-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-900 transition hover:bg-stone-50"
        >
          <MessageSquareShare className="h-4 w-4 text-stone-600" aria-hidden="true" />
          Send SMS
        </a>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(sosText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-900 transition hover:bg-stone-50"
        >
          <Send className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Share on WhatsApp
        </a>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4">
        <p className="text-xs font-semibold text-stone-900">
          Send Verified Responder Packet (Human-Checked Safety Gate)
        </p>
        <p className="mt-1 text-xs text-stone-600">
          Before transmitting a structured emergency or hospital packet, AegisBridge verifies that you have reviewed any warnings and confirmed flagged steps above.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={dispatching}
            onClick={() => triggerDispatch("CAD_CAP_WEBHOOK")}
            className="inline-flex items-center gap-1.5 rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send Emergency Dispatch Packet
          </button>
          <button
            type="button"
            disabled={dispatching}
            onClick={() => triggerDispatch("ER_FHIR_HANDOFF")}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-50 disabled:opacity-50"
          >
            Send Hospital Pre-Arrival Packet
          </button>
        </div>

        {dispatchError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{dispatchError}</span>
          </div>
        )}

        {dispatchReceipt && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
          >
            <p className="font-semibold">
              Verified &amp; Sent (Simulated) • {dispatchReceipt.dispatchId}
            </p>
            <p className="mt-0.5 text-emerald-800">{dispatchReceipt.summary}</p>
          </div>
        )}

        <details className="mt-3 text-xs">
          <summary className="cursor-pointer font-medium text-stone-600 hover:text-stone-950">
            Inspect structured CAP-1.2 alert payload
          </summary>
          <pre className="mt-2 max-h-40 overflow-auto rounded-xl border border-stone-200 bg-white p-3 font-mono text-[10px] text-stone-700">
            {JSON.stringify(capDispatchPayload, null, 2)}
          </pre>
        </details>
      </div>
    </div>
  );
});
