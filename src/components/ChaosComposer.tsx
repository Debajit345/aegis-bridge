"use client";

import {
  ArrowRight,
  FileText,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import { DragEvent, useRef, useState } from "react";
import { VoiceRecorder } from "./VoiceRecorder";

export interface AttachedItem {
  id: string;
  file: File;
  previewUrl?: string;
}

interface ChaosComposerProps {
  messyText: string;
  onMessyTextChange: (val: string) => void;
  contextNotes: string;
  onContextNotesChange: (val: string) => void;
  locationHint: string;
  onLocationHintChange: (val: string) => void;
  coords: { latitude: number; longitude: number } | null;
  onRequestGps: () => void;
  gpsLoading: boolean;
  attachments: AttachedItem[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onAudioCaptured: (file: File | null) => void;
  resetSignal?: number;
  model: string;
  onModelChange: (model: string) => void;
  isSubmitting: boolean;
  stageLabel: string;
  onSubmit: () => void;
}

export function ChaosComposer({
  messyText,
  onMessyTextChange,
  contextNotes,
  onContextNotesChange,
  locationHint,
  onLocationHintChange,
  coords,
  onRequestGps,
  gpsLoading,
  attachments,
  onAddFiles,
  onRemoveAttachment,
  onAudioCaptured,
  resetSignal = 0,
  model,
  onModelChange,
  isSubmitting,
  stageLabel,
  onSubmit,
}: ChaosComposerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [showExtraContext, setShowExtraContext] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isExtraVisible = showExtraContext || Boolean(contextNotes.trim());

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  return (
    <section
      aria-labelledby="input-section-heading"
      className="flex flex-col gap-5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 no-print"
    >
      <div>
        <span className="font-mono text-[11px] uppercase tracking-widest text-stone-400">
          Step 01 — Input
        </span>
        <h2
          id="input-section-heading"
          className="mt-1 font-serif text-2xl tracking-tight text-stone-950"
        >
          Share what&apos;s happening
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-stone-500">
          Describe the situation in plain words, record your voice, or drop photos of prescriptions, medical papers, weather, or road hazards.
        </p>
      </div>

      {/* Voice Note */}
      <VoiceRecorder
        resetSignal={resetSignal}
        onAudioCaptured={onAudioCaptured}
        onLiveTranscript={(transcript) => {
          if (transcript) {
            onMessyTextChange(
              messyText ? `${messyText}\n[Voice note]: ${transcript}` : `[Voice note]: ${transcript}`
            );
          }
        }}
      />

      {/* Primary Unstructured Message */}
      <div>
        <label htmlFor="messy-situation-input" className="block text-xs font-medium text-stone-700">
          What happened or what do you need help with?
        </label>
        <textarea
          id="messy-situation-input"
          rows={4}
          value={messyText}
          onChange={(e) => onMessyTextChange(e.target.value)}
          placeholder="Example: My father is dizzy with bleeding gums after taking morning pills, or water is rising near our street and we need a safe route..."
          className="mt-1.5 w-full rounded-2xl border border-stone-200 bg-stone-50/50 px-3.5 py-3 text-sm leading-relaxed text-stone-900 placeholder-stone-400 transition focus:border-stone-900 focus:bg-white focus:outline-none"
        />
      </div>

      {/* File Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Upload photos, prescriptions, PDFs, or audio files"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`cursor-pointer rounded-2xl border border-dashed px-4 py-4 text-center transition ${
          isDragging
            ? "border-stone-900 bg-stone-100"
            : "border-stone-300 bg-stone-50/60 hover:border-stone-400 hover:bg-stone-100/60"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,audio/*,application/pdf,text/plain"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onAddFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="text-xs font-medium text-stone-800">
          Drop photos, medical papers, PDFs, or audio clips — or click to browse
        </p>
        <p className="mt-0.5 text-[11px] text-stone-500">
          PNG, JPG, PDF, WebM/MP3/WAV, TXT (up to 12 MB each)
        </p>
      </div>

      {/* Attached Files Preview */}
      {attachments.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {attachments.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-10 w-10 shrink-0 rounded-xl border border-stone-200 object-cover"
                  />
                ) : item.file.type.startsWith("image/") ? (
                  <ImageIcon className="h-5 w-5 shrink-0 text-stone-600" aria-hidden="true" />
                ) : (
                  <FileText className="h-5 w-5 shrink-0 text-stone-600" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-stone-900">{item.file.name}</p>
                  <p className="text-[11px] text-stone-500">
                    {(item.file.size / 1024).toFixed(0)} KB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemoveAttachment(item.id)}
                className="rounded-full p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-red-600"
                aria-label={`Remove attachment ${item.file.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Optional Extra Notes Disclosure */}
      <div>
        {!isExtraVisible ? (
          <button
            type="button"
            onClick={() => setShowExtraContext(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 transition hover:text-stone-950"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add extra news alerts, traffic logs, or chat messages
          </button>
        ) : (
          <div>
            <label htmlFor="extra-context-input" className="block text-xs font-medium text-stone-700">
              Extra context (news snippets, traffic updates, forwarded messages)
            </label>
            <textarea
              id="extra-context-input"
              rows={2}
              value={contextNotes}
              onChange={(e) => onContextNotesChange(e.target.value)}
              placeholder="Paste any local alerts, rumors, or forwarded family notes..."
              className="mt-1.5 w-full rounded-2xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-stone-800 placeholder-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Location Row */}
      <div className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-stone-50/70 p-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="location-hint-input" className="block text-xs font-medium text-stone-700">
            Location (for live weather &amp; nearby hospitals or shelters)
          </label>
          <input
            id="location-hint-input"
            type="text"
            value={locationHint}
            onChange={(e) => onLocationHintChange(e.target.value)}
            placeholder="City, neighborhood, or landmark"
            className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-900 placeholder-stone-400 focus:border-stone-900 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={onRequestGps}
          disabled={gpsLoading}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition hover:bg-stone-100 disabled:opacity-50"
        >
          {gpsLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {coords
            ? `Located (${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)})`
            : "Detect Location"}
        </button>
      </div>

      {/* Submit + Model Control */}
      <div className="flex flex-col gap-2.5 pt-1">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmit}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-950 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span aria-live="polite">{stageLabel}</span>
            </>
          ) : (
            <>
              <span>Analyze &amp; Verify Safety</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="flex items-center justify-between px-1 text-[11px] text-stone-500">
          <span>Checks conflicts, weather &amp; nearby help automatically</span>
          <label className="inline-flex items-center gap-1.5">
            <span className="sr-only">Gemini Model</span>
            <select
              value={model}
              onChange={(e) => onModelChange(e.target.value)}
              aria-label="Select Gemini model"
              className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 focus:border-stone-900 focus:outline-none"
            >
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Fast)</option>
              <option value="gemini-3.5-flash">Gemini 3.5 Flash</option>
              <option value="gemini-pro-latest">Gemini Pro</option>
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
