"use client";

import { Check, Copy, Download, Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { memo } from "react";
import { downloadJsonFile } from "@/lib/media-utils";
import { formatSourceLabel } from "@/lib/presentation";
import { VerifiedBridgeResponse } from "@/lib/schemas";

interface EmergencyCardTabProps {
  result: VerifiedBridgeResponse;
  sosText: string;
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
}

export const EmergencyCardTab = memo(function EmergencyCardTab({
  result,
  sosText,
  copiedKey,
  onCopy,
}: EmergencyCardTabProps) {
  const { extraction, fhirBundle, qrPayload, requestId } = result;

  return (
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
            <span className="font-mono text-[11px] text-stone-500">Ref: {requestId}</span>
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
          onClick={() => onCopy("summary", sosText)}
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
            onClick={() => onCopy("fhir", JSON.stringify(fhirBundle, null, 2))}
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
            onClick={() => downloadJsonFile(`aegis-fhir-${requestId}.json`, fhirBundle)}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download FHIR File
          </button>
        </div>
      </details>
    </div>
  );
});
