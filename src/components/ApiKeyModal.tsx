"use client";

import { KeyRound, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";

interface ApiKeyModalProps {
  isOpen: boolean;
  currentKey: string;
  hasServerKey: boolean;
  onSave: (key: string) => void;
  onClose: () => void;
}

export function ApiKeyModal({
  isOpen,
  currentKey,
  hasServerKey,
  onSave,
  onClose,
}: ApiKeyModalProps) {
  const [draft, setDraft] = useState(currentKey);

  useEffect(() => {
    setDraft(currentKey);
  }, [currentKey, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-800">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="api-key-modal-title" className="text-base font-semibold text-stone-950">
                Use your own Gemini API key
              </h2>
              <p className="text-xs text-stone-500">
                Optional. Kept only in this tab&apos;s memory and never saved to disk.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
            aria-label="Close API key dialog"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-700">
          <div className="flex items-center gap-2 font-medium text-emerald-700">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {hasServerKey
                ? "Server AI key is active and ready."
                : "No server key found — paste your key below or use the built-in examples."}
            </span>
          </div>
        </div>

        <label htmlFor="byok-gemini-input" className="mt-4 block text-xs font-medium text-stone-700">
          Google Gemini API Key
          <input
            id="byok-gemini-input"
            type="password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste your Gemini API key..."
            className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 font-mono text-xs text-stone-900 placeholder-stone-400 focus:border-stone-900 focus:outline-none"
          />
        </label>

        <div className="mt-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft("");
              onSave("");
              onClose();
            }}
            className="rounded-full border border-stone-300 px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
          >
            Clear Key
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-3.5 py-2 text-xs font-medium text-stone-600 hover:text-stone-950"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft.trim());
                onClose();
              }}
              className="rounded-full bg-stone-950 px-5 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
