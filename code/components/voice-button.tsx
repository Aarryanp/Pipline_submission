"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";

// Say it instead of typing it. Uses the browser's own speech recognition
// (Chrome, Edge and Safari), so nothing is uploaded by us and it costs nothing.
// Each finished sentence is handed to onText. Hidden where the browser can't do it.

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function VoiceButton({ onText, className }: { onText: (text: string) => void; className?: string }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);

  // Only known in the browser, after the first paint.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setSupported(recognitionClass() !== null), []);
  useEffect(() => () => rec.current?.stop(), []);

  if (!supported) return null;

  function toggle() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const R = recognitionClass();
    if (!R) return;
    const r = new R();
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim());
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={listening ? "Stop" : "Say it"}
      className={cn(
        "press inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
        listening ? "bg-destructive text-primary-foreground" : "bg-primary-soft text-primary",
        className,
      )}
    >
      {listening ? (
        <>
          <span className="relative flex size-3 items-center justify-center">
            <span className="absolute size-3 animate-ping rounded-full bg-primary-foreground/60" />
            <Square className="size-2.5 fill-current" />
          </span>
          Listening… tap to stop
        </>
      ) : (
        <>
          <Mic className="size-4" /> Say it
        </>
      )}
    </button>
  );
}
