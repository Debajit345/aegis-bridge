"use client";

import {
  AlertCircle,
  KeyRound,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ActionChecklist } from "@/components/ActionChecklist";
import { ApiKeyModal } from "@/components/ApiKeyModal";
import { AttachedItem, ChaosComposer } from "@/components/ChaosComposer";
import { EvidenceDrawer } from "@/components/EvidenceDrawer";
import { SystemBridgesPanel } from "@/components/SystemBridgesPanel";
import { VerificationBanner } from "@/components/VerificationBanner";
import { DEMO_SCENARIOS, DemoScenarioDefinition } from "@/lib/demo-scenarios";
import { VerifiedBridgeResponse } from "@/lib/schemas";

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

async function svgToPngFile(svgText: string, filename: string): Promise<File> {
  try {
    const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG load failed"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 840;
    canvas.height = 520;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    ctx.drawImage(img, 0, 0, 840, 520);
    URL.revokeObjectURL(url);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!pngBlob) throw new Error("PNG encode failed");
    return new File([pngBlob], filename, { type: "image/png" });
  } catch {
    return new File([svgText], filename.replace(/\.png$/i, ".svg"), {
      type: "image/svg+xml",
    });
  }
}

export default function HomePage() {
  const [hasServerKey, setHasServerKey] = useState(false);
  const [byokKey, setByokKey] = useState("");
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
  const [model, setModel] = useState("gemini-3.5-flash-lite");

  const [messyText, setMessyText] = useState("");
  const [contextNotes, setContextNotes] = useState("");
  const [locationHint, setLocationHint] = useState("");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const [attachments, setAttachments] = useState<AttachedItem[]>([]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stageLabel, setStageLabel] = useState("Reading your inputs...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [result, setResult] = useState<VerifiedBridgeResponse | null>(null);
  const [confirmedActionIds, setConfirmedActionIds] = useState<string[]>([]);
  const [conflictsAcknowledged, setConflictsAcknowledged] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data: { hasServerKey?: boolean; defaultModel?: string }) => {
        if (typeof data.hasServerKey === "boolean") setHasServerKey(data.hasServerKey);
        if (data.defaultModel) setModel(data.defaultModel);
      })
      .catch(() => {
        // ignore health check errors
      });
  }, []);

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    setAttachments((prev) => [
      ...prev,
      ...incoming.map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
      })),
    ]);
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const clearAll = () => {
    attachments.forEach((a) => {
      if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
    });
    setAttachments([]);
    setAudioFile(null);
    setResetSignal((n) => n + 1);
    setMessyText("");
    setContextNotes("");
    setLocationHint("");
    setCoords(null);
    setActiveScenarioId(null);
    setResult(null);
    setErrorMsg(null);
    setConfirmedActionIds([]);
    setConflictsAcknowledged(false);
  };

  const loadScenario = async (scenario: DemoScenarioDefinition) => {
    clearAll();
    setActiveScenarioId(scenario.id);
    setMessyText(scenario.messyTextInput);
    setContextNotes(scenario.contextNotes);
    setLocationHint(scenario.defaultLocationQuery);
    setCoords(scenario.defaultCoords);
    const pngFile = await svgToPngFile(
      scenario.syntheticDocumentSvg,
      scenario.syntheticDocumentTitle
    );
    addFiles([pngFile]);
  };

  const fallbackLocate = async (reason?: string) => {
    try {
      const url = locationHint.trim()
        ? `/api/locate?q=${encodeURIComponent(locationHint.trim())}`
        : "/api/locate";
      const res = await fetch(url);
      const data = (await res.json()) as {
        latitude?: number;
        longitude?: number;
        label?: string;
        error?: string;
      };
      if (res.ok && data.latitude !== undefined && data.longitude !== undefined) {
        setCoords({ latitude: data.latitude, longitude: data.longitude });
        if (!locationHint.trim() && data.label) {
          setLocationHint(data.label);
        }
        setErrorMsg(null);
      } else {
        setErrorMsg(
          data.error ||
            reason ||
            "Could not detect your location automatically — type a city or landmark instead."
        );
      }
    } catch {
      setErrorMsg(
        reason || "Could not detect your location automatically — type a city or landmark instead."
      );
    } finally {
      setGpsLoading(false);
    }
  };

  const requestGps = () => {
    setErrorMsg(null);
    setGpsLoading(true);
    if (!navigator.geolocation) {
      void fallbackLocate("Browser location is unavailable.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setGpsLoading(false);
      },
      (err) => {
        void fallbackLocate(`Browser GPS unavailable (${err.message}).`);
      },
      { enableHighAccuracy: false, timeout: 4500 }
    );
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    setStageLabel("1/3 Reading voice, photos & text...");
    const t1 = setTimeout(
      () => setStageLabel("2/3 Checking safety conflicts, weather & nearby help..."),
      900
    );
    const t2 = setTimeout(
      () => setStageLabel("3/3 Preparing your verified action plan..."),
      1900
    );

    try {
      const formData = new FormData();
      formData.append("messyText", messyText);
      formData.append("contextNotes", contextNotes);
      formData.append("model", model);
      if (activeScenarioId) formData.append("demoScenarioId", activeScenarioId);
      if (locationHint.trim()) formData.append("locationHint", locationHint.trim());
      if (coords) {
        formData.append("latitude", String(coords.latitude));
        formData.append("longitude", String(coords.longitude));
      }
      for (const att of attachments) {
        formData.append("files", att.file);
      }
      if (audioFile) {
        formData.append("files", audioFile);
      }

      const headers: Record<string, string> = {};
      if (byokKey.trim()) {
        headers["x-gemini-api-key"] = byokKey.trim();
      }

      const res = await fetch("/api/triage", {
        method: "POST",
        headers,
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not analyze your inputs. Please try again.");
      } else {
        setResult(data as VerifiedBridgeResponse);
        setConfirmedActionIds([]);
        setConflictsAcknowledged(false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error while analyzing.");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      setIsSubmitting(false);
    }
  };

  const toggleConfirmAction = (id: string) => {
    setConfirmedActionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const liveReady = Boolean(byokKey.trim()) || hasServerKey;

  return (
    <div className="min-h-screen bg-[#fafaf9] text-stone-900">
      {/* Minimal Header */}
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
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-950"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </header>

      <main id="main-workspace" className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        {/* Editorial Hero — Clear Purpose in 3 Seconds */}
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

        {/* Minimal Real-World Example Switcher */}
        <section aria-labelledby="examples-heading" className="mb-8 no-print">
          <p
            id="examples-heading"
            className="mb-2.5 text-xs font-medium text-stone-500"
          >
            Try a real-world example:
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {DEMO_SCENARIOS.map((sc) => {
              const selected = activeScenarioId === sc.id;
              const meta = SCENARIO_PLAIN_TITLES[sc.id];
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => loadScenario(sc)}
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

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 no-print"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Main 2-Column Editorial Workspace */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ChaosComposer
              messyText={messyText}
              onMessyTextChange={setMessyText}
              contextNotes={contextNotes}
              onContextNotesChange={setContextNotes}
              locationHint={locationHint}
              onLocationHintChange={setLocationHint}
              coords={coords}
              onRequestGps={requestGps}
              gpsLoading={gpsLoading}
              attachments={attachments}
              onAddFiles={addFiles}
              onRemoveAttachment={removeAttachment}
              onAudioCaptured={setAudioFile}
              resetSignal={resetSignal}
              model={model}
              onModelChange={setModel}
              isSubmitting={isSubmitting}
              stageLabel={stageLabel}
              onSubmit={handleSubmit}
            />
          </div>

          <div className="flex flex-col gap-6 lg:col-span-7" aria-live="polite">
            {result ? (
              <>
                <VerificationBanner
                  key={`banner-${result.requestId}`}
                  result={result}
                  conflictsAcknowledged={conflictsAcknowledged}
                  onToggleAcknowledgeConflicts={setConflictsAcknowledged}
                />
                <ActionChecklist
                  key={`actions-${result.requestId}`}
                  actions={result.verifiedActions}
                  confirmedIds={confirmedActionIds}
                  onToggleConfirm={toggleConfirmAction}
                />
                <SystemBridgesPanel
                  key={`bridges-${result.requestId}`}
                  result={result}
                  confirmedActionIds={confirmedActionIds}
                  conflictsAcknowledged={conflictsAcknowledged}
                />
                <EvidenceDrawer
                  key={`evidence-${result.requestId}`}
                  facts={result.verification.facts}
                  warnings={result.grounding.warnings}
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

      <ApiKeyModal
        isOpen={isKeyModalOpen}
        currentKey={byokKey}
        hasServerKey={hasServerKey}
        onSave={setByokKey}
        onClose={() => setIsKeyModalOpen(false)}
      />
    </div>
  );
}
