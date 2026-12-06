"use client";

import { AlertCircle, KeyRound, RotateCcw, ShieldCheck } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { ActionChecklist } from "@/components/ActionChecklist";
import { ChaosComposer } from "@/components/ChaosComposer";
import { EvidenceDrawer } from "@/components/EvidenceDrawer";
import { VerificationBanner } from "@/components/VerificationBanner";
import { useTriageSession } from "@/hooks/useTriageSession";
import { DEMO_SCENARIOS } from "@/lib/demo-scenarios";

const SystemBridgesPanel = dynamic(
  () => import("@/components/SystemBridgesPanel").then((m) => m.SystemBridgesPanel),
  {
    loading: () => (
      <div className="h-56 animate-pulse rounded-3xl border border-stone-200 bg-white/70" />
    ),
  }
);

const ApiKeyModal = dynamic(
  () => import("@/components/ApiKeyModal").then((m) => m.ApiKeyModal),
  { ssr: false }
);

const SCENARIO_PLAIN_TITLES: Record<string, { title: string; tag: string }> = {
  "medical-stack-conflict": {
    title: "Conflicting prescriptions & hidden allergy",
    tag: "Medical",
  },
  "flash-flood-evacuation": {
    title: "Flash flood & oxygen battery running low",
    tag: "Weather & Rescue",
  },
  "road-trauma-bystander": {
    title: "Highway crash & wallet medical ID",
    tag: "Trauma",
  },
};

export default function HomePage() {
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const session = useTriageSession();
  const liveReady = Boolean(session.byokKey.trim()) || session.hasServerKey;

  return (
    <div className="min-h-screen bg-[#fafaf9] text-stone-900">
      <header className="border-b border-stone-200/80 bg-[#fafaf9]/90 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-950 text-xs font-bold text-white">
              A
            </span>
            <span className="text-sm font-semibold tracking-tight text-stone-950">
              AegisBridge
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsKeyModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-950"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {liveReady ? "Gemini AI Ready" : "Add API Key"}
            </button>
            <button
              type="button"
              onClick={session.clearAll}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-950"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </header>

      <main id="main-workspace" className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <section className="mb-8 max-w-3xl no-print">
          <p className="font-mono text-[11px] uppercase tracking-widest text-stone-500">
            Universal Crisis &amp; Safety Bridge
          </p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-stone-950 sm:text-5xl">
            Turn messy real-world emergencies into clear, verified action.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
            When trouble hits, information is scattered across voice notes, prescriptions, flood photos, traffic alerts, and panicked texts. Put everything in one place—AegisBridge checks for hidden dangers and guides you to safe, verified help.
          </p>
        </section>

        <section aria-labelledby="examples-heading" className="mb-8 no-print">
          <p id="examples-heading" className="mb-2.5 text-xs font-medium text-stone-500">
            Try a real-world example:
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {DEMO_SCENARIOS.map((sc) => {
              const selected = session.activeScenarioId === sc.id;
              const meta = SCENARIO_PLAIN_TITLES[sc.id];
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => void session.loadScenario(sc)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                    selected
                      ? "border-stone-950 bg-white shadow-sm ring-1 ring-stone-950"
                      : "border-stone-200 bg-white/70 hover:border-stone-400 hover:bg-white"
                  }`}
                >
                  <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
                    {meta?.tag ?? sc.badge}
                  </span>
                  <span className="mt-1 text-sm font-semibold text-stone-950">
                    {meta?.title ?? sc.label}
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-stone-500">
                    {sc.shortDescription}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {session.errorMsg && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 no-print"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{session.errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ChaosComposer
              messyText={session.messyText}
              onMessyTextChange={session.setMessyText}
              contextNotes={session.contextNotes}
              onContextNotesChange={session.setContextNotes}
              locationHint={session.locationHint}
              onLocationHintChange={session.setLocationHint}
              coords={session.coords}
              onRequestGps={session.requestGps}
              gpsLoading={session.gpsLoading}
              attachments={session.attachments}
              onAddFiles={session.addFiles}
              onRemoveAttachment={session.removeAttachment}
              onAudioCaptured={session.setAudioFile}
              onAppendTranscript={session.appendTranscript}
              resetSignal={session.resetSignal}
              model={session.model}
              onModelChange={session.setModel}
              isSubmitting={session.isSubmitting}
              stageLabel={session.stageLabel}
              onSubmit={session.handleSubmit}
            />
          </div>

          <div className="flex flex-col gap-6 lg:col-span-7" aria-live="polite">
            {session.result ? (
              <>
                <VerificationBanner
                  key={`banner-${session.result.requestId}`}
                  result={session.result}
                  conflictsAcknowledged={session.conflictsAcknowledged}
                  onToggleAcknowledgeConflicts={session.setConflictsAcknowledged}
                />
                <ActionChecklist
                  key={`actions-${session.result.requestId}`}
                  actions={session.result.verifiedActions}
                  confirmedIds={session.confirmedActionIds}
                  onToggleConfirm={session.toggleConfirmAction}
                />
                <SystemBridgesPanel
                  key={`bridges-${session.result.requestId}`}
                  result={session.result}
                  confirmedActionIds={session.confirmedActionIds}
                  conflictsAcknowledged={session.conflictsAcknowledged}
                />
                <EvidenceDrawer
                  key={`evidence-${session.result.requestId}`}
                  facts={session.result.verification.facts}
                  warnings={session.result.grounding.warnings}
                />
              </>
            ) : (
              <div className="flex h-full min-h-[440px] flex-col justify-between rounded-3xl border border-stone-200 bg-white/60 p-7 sm:p-9">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-stone-400">
                    How It Works
                  </span>
                  <h2 className="mt-2 font-serif text-3xl text-stone-950">
                    From scattered inputs to safe, verified action.
                  </h2>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-stone-600">
                    Choose an example above or add your own message, voice recording, or photos on the left. We never act blindly—every detail is checked against medical safety rules and live local data.
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-4 border-t border-stone-200 pt-6 sm:grid-cols-3">
                  <div>
                    <p className="font-mono text-xs text-stone-400">01</p>
                    <p className="mt-1 text-sm font-semibold text-stone-950">Understand</p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-500">
                      Gemini reads voice notes, messy handwriting, and photos together.
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-xs text-stone-400">02</p>
                    <p className="mt-1 text-sm font-semibold text-stone-950">Verify</p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-500">
                      Safety rules catch allergy clashes, duplicate pills, and live weather risks.
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-xs text-stone-400">03</p>
                    <p className="mt-1 text-sm font-semibold text-stone-950">Act Safely</p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-500">
                      Get clear steps, nearby hospitals, and a printable QR card for responders.
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2 text-xs text-stone-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Every dangerous warning requires your confirmation before sending.</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {isKeyModalOpen && (
        <ApiKeyModal
          isOpen={isKeyModalOpen}
          currentKey={session.byokKey}
          hasServerKey={session.hasServerKey}
          onSave={session.setByokKey}
          onClose={() => setIsKeyModalOpen(false)}
        />
      )}
    </div>
  );
}
