"use client";

import {
  Check,
  CloudRain,
  Compass,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  MessageSquareShare,
  PhoneCall,
  Printer,
  Send,
  ShieldAlert,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import {
  FACILITY_KIND_LABELS,
  formatSourceLabel,
  sanitizePhoneHref,
  URGENCY_META,
} from "@/lib/presentation";
import { VerifiedBridgeResponse } from "@/lib/schemas";

interface SystemBridgesPanelProps {
  result: VerifiedBridgeResponse;
  confirmedActionIds: string[];
  conflictsAcknowledged: boolean;
}

type BridgeTab = "handoff" | "grounding" | "dispatch";

interface DispatchReceipt {
  dispatchId: string;
  status: string;
  transmittedAt: string;
  summary: string;
  echoedProtocol: string;
}

export function SystemBridgesPanel({
  result,
  confirmedActionIds,
  conflictsAcknowledged,
}: SystemBridgesPanelProps) {
  const [activeTab, setActiveTab] = useState<BridgeTab>("handoff");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [dispatchReceipt, setDispatchReceipt] = useState<DispatchReceipt | null>(null);

  const { extraction, verification, grounding, fhirBundle, qrPayload, capDispatchPayload } =
    result;

  const requiredConfirmIds = result.verifiedActions
    .filter((a) => a.requiresHumanConfirm)
    .map((a) => a.id);

  const hasCriticalConflicts = verification.alerts.some((a) => a.severity === "CRITICAL");
  const emergencyHref = sanitizePhoneHref(extraction.recommendedEmergencyNumber);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setDispatchError("Clipboard access was blocked by the browser. Use Download instead.");
    }
  };

  const downloadJson = (filename: string, obj: Record<string, unknown>) => {
    const blob = new Blob([JSON.stringify(obj, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sosText = [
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
            Nearby Help ({grounding.facilities.length})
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

      {/* TAB 1: EMERGENCY CARD */}
      {activeTab === "handoff" && (
        <div
          role="tabpanel"
          id="panel-handoff"
          aria-labelledby="tab-handoff"
          className="mt-5 flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto]">
            <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 print-card">
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-2">
                <span className="text-xs font-semibold text-stone-700">
                  Responder / Hospital Summary Card
                </span>
                <span className="font-mono text-[11px] text-stone-500">
                  Ref: {result.requestId}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-stone-800">
                <strong className="text-stone-600">Person / Situation: </strong>
                {extraction.medical.patientSummary ?? extraction.humanIntent}
              </p>

              {extraction.medical.allergies.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  <strong>KNOWN ALLERGIES: </strong>
                  {extraction.medical.allergies.join(" • ")}
                </div>
              )}

              {extraction.medical.symptoms.length > 0 && (
                <div className="text-xs text-stone-700">
                  <strong className="text-stone-600">Symptoms: </strong>
                  {extraction.medical.symptoms.join(", ")}
                </div>
              )}

              {extraction.medical.medications.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-stone-600">Medications Found:</p>
                  <ul className="mt-1.5 space-y-1 text-xs text-stone-800">
                    {extraction.medical.medications.map((med, i) => (
                      <li
                        key={`${med.name}-${i}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5"
                      >
                        <span>
                          {med.name} {med.dosage ?? ""}{" "}
                          <span className="text-stone-500">{med.frequency ?? ""}</span>
                        </span>
                        <span className="text-[11px] text-stone-500">
                          {formatSourceLabel(med.sourceRef)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {extraction.hazards.immediateDangers.length > 0 && (
                <div className="text-xs text-amber-800">
                  <strong>Active Hazards: </strong>
                  {extraction.hazards.immediateDangers.join(" • ")}
                </div>
              )}

              {extraction.hazards.blockedRoutes.length > 0 && (
                <div className="text-xs text-stone-700">
                  <strong className="text-stone-600">Blocked Routes: </strong>
                  {extraction.hazards.blockedRoutes.join(" • ")}
                </div>
              )}

              {extraction.hazards.shelterNeeds.length > 0 && (
                <div className="text-xs text-stone-700">
                  <strong className="text-stone-600">Shelter / Power Needs: </strong>
                  {extraction.hazards.shelterNeeds.join(" • ")}
                </div>
              )}
            </div>

            {/* Scannable Offline QR Card */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-4">
              <QRCodeSVG
                value={qrPayload}
                size={136}
                level="M"
                title="Scannable offline emergency summary QR code"
              />
              <p className="mt-2.5 text-center font-mono text-[10px] font-semibold uppercase tracking-wider text-stone-600">
                Scan for offline summary
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full bg-stone-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print or Save PDF Card
            </button>
            <button
              type="button"
              onClick={() => copyText("summary", sosText)}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 transition hover:bg-stone-50"
            >
              {copiedKey === "summary" ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Copy Plain Summary
            </button>
          </div>

          <details className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3 text-xs no-print">
            <summary className="cursor-pointer font-medium text-stone-700 hover:text-stone-950">
              For hospital IT &amp; developers: Export standard HL7 FHIR R4 Bundle
            </summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyText("fhir", JSON.stringify(fhirBundle, null, 2))}
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
              >
                {copiedKey === "fhir" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Copy FHIR JSON
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadJson(`aegis-fhir-${result.requestId}.json`, fhirBundle)
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download FHIR File
              </button>
            </div>
          </details>
        </div>
      )}

      {/* TAB 2: WEATHER & NEARBY HELP */}
      {activeTab === "grounding" && (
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
                  <span>
                    Live Weather — {grounding.resolvedLocationName ?? "Detected Area"}
                  </span>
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
                    {grounding.weather.windGustKmh
                      ? ` / ${grounding.weather.windGustKmh}`
                      : ""}{" "}
                    km/h
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-600">
              Add a city name or click Detect Location to load live local weather and nearby help.
            </div>
          )}

          {extraction.hazards.blockedRoutes.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <strong>Roads or areas to avoid: </strong>
              {extraction.hazards.blockedRoutes.join(" • ")}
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
      )}

      {/* TAB 3: CALL & SEND ALERT */}
      {activeTab === "dispatch" && (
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
      )}
    </section>
  );
}
