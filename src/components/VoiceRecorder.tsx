"use client";

import { Mic, Square, Trash2, Volume2 } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";

interface VoiceRecorderProps {
  resetSignal?: number;
  onAudioCaptured: (file: File | null) => void;
  onLiveTranscript?: (transcript: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike & { isFinal?: boolean }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

export const VoiceRecorder = memo(function VoiceRecorder({
  resetSignal = 0,
  onAudioCaptured,
  onLiveTranscript,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (resetSignal === 0) return;
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setElapsedSec(0);
    setMicError(null);
  }, [resetSignal]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("Microphone access is not available in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const ext = mimeType.includes("webm") ? "webm" : "m4a";
        const file = new File([blob], `voice_note_${Date.now()}.${ext}`, { type: mimeType });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        onAudioCaptured(file);
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setElapsedSec(0);
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec && onLiveTranscript) {
        try {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = false;
          rec.lang = "en-US";
          rec.onresult = (event) => {
            const startIdx = event.resultIndex ?? 0;
            const finalized: string[] = [];
            for (let i = startIdx; i < event.results.length; i++) {
              const res = event.results[i];
              if (res.isFinal === undefined || res.isFinal) {
                finalized.push(res[0].transcript);
              }
            }
            const chunk = finalized.join(" ").trim();
            if (chunk) onLiveTranscript(chunk);
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Raw audio still uploads directly
        }
      }
    } catch (err) {
      setMicError(
        err instanceof Error ? err.message : "Could not access microphone."
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setElapsedSec(0);
    onAudioCaptured(null);
  };

  const formattedTime = `${String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:${String(
    elapsedSec % 60
  ).padStart(2, "0")}`;

  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-900 shadow-sm transition hover:border-stone-400 hover:bg-stone-50"
            >
              <Mic className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
              Record Voice Note
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              aria-live="polite"
              className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              Stop Recording ({formattedTime})
            </button>
          )}
          <span className="text-xs text-stone-500">
            {isRecording ? "Listening..." : "Speak naturally if typing is hard"}
          </span>
        </div>

        {audioUrl && !isRecording && (
          <button
            type="button"
            onClick={clearAudio}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-900"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            Remove
          </button>
        )}
      </div>

      {audioUrl && !isRecording && (
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5">
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-stone-500" aria-hidden="true" />
          <audio controls src={audioUrl} className="h-8 w-full" aria-label="Recorded voice note" />
        </div>
      )}

      {micError && (
        <p role="alert" className="mt-2 text-xs text-amber-700">
          {micError}
        </p>
      )}
    </div>
  );
});
