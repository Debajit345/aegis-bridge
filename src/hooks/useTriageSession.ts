"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AttachedItem } from "@/components/ChaosComposer";
import { DemoScenarioDefinition } from "@/lib/demo-scenarios";
import { svgToPngFile } from "@/lib/media-utils";
import { VerifiedBridgeResponse } from "@/lib/schemas";

export function useTriageSession() {
  const [hasServerKey, setHasServerKey] = useState(false);
  const [byokKey, setByokKey] = useState("");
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

  const stageTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const attachmentsRef = useRef<AttachedItem[]>([]);
  attachmentsRef.current = attachments;

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data: { hasServerKey?: boolean; defaultModel?: string }) => {
        if (typeof data.hasServerKey === "boolean") setHasServerKey(data.hasServerKey);
        if (data.defaultModel) setModel(data.defaultModel);
      })
      .catch(() => {
        // Non-fatal; UI defaults remain valid
      });

    return () => {
      stageTimersRef.current.forEach(clearTimeout);
      abortControllerRef.current?.abort();
      attachmentsRef.current.forEach((a) => {
        if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
      });
    };
  }, []);

  const addFiles = useCallback((fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    setAttachments((prev) => [
      ...prev,
      ...incoming.map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
      })),
    ]);
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setAttachments((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }, []);

  const appendTranscript = useCallback((transcript: string) => {
    if (!transcript) return;
    setMessyText((prev) =>
      prev ? `${prev}\n[Voice note]: ${transcript}` : `[Voice note]: ${transcript}`
    );
  }, []);

  const clearAll = useCallback(() => {
    abortControllerRef.current?.abort();
    stageTimersRef.current.forEach(clearTimeout);
    setAttachments((prev) => {
      prev.forEach((a) => {
        if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
      });
      return [];
    });
    setAudioFile(null);
    setResetSignal((n) => n + 1);
    setMessyText("");
    setContextNotes("");
    setLocationHint("");
    setCoords(null);
    setActiveScenarioId(null);
    setResult(null);
    setErrorMsg(null);
    setIsSubmitting(false);
    setConfirmedActionIds([]);
    setConflictsAcknowledged(false);
  }, []);

  const loadScenario = useCallback(
    async (scenario: DemoScenarioDefinition) => {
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
    },
    [addFiles, clearAll]
  );

  const fallbackLocate = useCallback(
    async (reason?: string) => {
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
    },
    [locationHint]
  );

  const requestGps = useCallback(() => {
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
  }, [fallbackLocate]);

  const handleSubmit = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorMsg(null);
    setIsSubmitting(true);
    setStageLabel("1/3 Reading voice, photos & text...");
    stageTimersRef.current.forEach(clearTimeout);
    const t1 = setTimeout(
      () => setStageLabel("2/3 Checking safety conflicts, weather & nearby help..."),
      800
    );
    const t2 = setTimeout(
      () => setStageLabel("3/3 Preparing your verified action plan..."),
      1800
    );
    stageTimersRef.current = [t1, t2];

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
        signal: controller.signal,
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
      if (err instanceof Error && err.name === "AbortError") return;
      setErrorMsg(err instanceof Error ? err.message : "Network error while analyzing.");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      if (!controller.signal.aborted) {
        setIsSubmitting(false);
      }
    }
  }, [
    activeScenarioId,
    attachments,
    audioFile,
    byokKey,
    contextNotes,
    coords,
    locationHint,
    messyText,
    model,
  ]);

  const toggleConfirmAction = useCallback((id: string) => {
    setConfirmedActionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  return {
    hasServerKey,
    byokKey,
    setByokKey,
    model,
    setModel,
    messyText,
    setMessyText,
    contextNotes,
    setContextNotes,
    locationHint,
    setLocationHint,
    coords,
    gpsLoading,
    attachments,
    resetSignal,
    activeScenarioId,
    isSubmitting,
    stageLabel,
    errorMsg,
    result,
    confirmedActionIds,
    conflictsAcknowledged,
    setConflictsAcknowledged,
    setAudioFile,
    addFiles,
    removeAttachment,
    appendTranscript,
    clearAll,
    loadScenario,
    requestGps,
    handleSubmit,
    toggleConfirmAction,
  };
}
