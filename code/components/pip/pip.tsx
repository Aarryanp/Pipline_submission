"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, AudioLines, BookOpen, Check, ExternalLink, Loader2, Mic, Square, Volume2, X } from "lucide-react";
import { DEFAULT_VOICE, PLACES, TOUR, VOICES, isVoice, type PipAction, type Place, type Suggestion, type Tone, type Turn, type VoiceName } from "@/lib/pip";
import { learnLinks, type Tip } from "@/lib/pip-tips";
import { NOTICE_EVENT, type Notice } from "@/lib/pip-notice";
import { cn } from "@/lib/utils";
import { useBackCloses } from "@/lib/use-back-closes";
import { addResumeSkills } from "@/app/(app)/profile/resume/actions";
import { PipFigure, type PipMood } from "./pip-figure";
import { TourFlyer } from "./tour-flyer";
import { uncoverTour } from "@/lib/tour-cover";
import { TourDemo, type DemoScreen } from "./tour-demo";
import { PipWelcome } from "./pip-welcome";
import { usePipInbox } from "./use-pip-inbox";
import { boop, playClip, type Playback } from "./voice";

// Pip on every student screen: a small figure in the corner. Press it to
// talk. Type, or press the mic and speak; Pip answers out loud (Gemini's
// voice, or the browser's own if that's resting) and in writing. Suggested
// changes to a joined event come as cards with tick boxes; nothing is saved
// until you press Approve.

type Message = {
  who: "you" | "pip";
  text: string;
  go?: Place | null;
  suggestions?: Suggestion[];
  eventId?: string | null;
  state?: "open" | "saved" | "skipped";
  action?: PipAction | null;
  note?: string; // an application note Pip wrote, to copy
  tone?: Tone; // how Pip would say it, if you tap to hear it
};


const TOUR_STEP = "pp-pip-tour";
// A different gesture at each tour stop.
const TOUR_MOODS: PipMood[] = ["wave", "look", "happy", "talking", "wink", "happy", "look", "talking", "wink", "happy", "wave"];
const VOICE = "pp-pip-voice";

function readJson<T>(store: Storage, key: string, fallback: T): T {
  try {
    return (JSON.parse(store.getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function Pip({ userId }: { userId: string | null }) {
  const owner = userId ?? "visitor";
  const store = "pp-pip-chat:" + owner;
  const seenKey = "pp-pip-seen:" + owner;
  const noticesKey = "pp-pip-notices:" + owner;
  const poppedKey = "pp-pip-popped:" + owner; // this session's one pop-up is used
  const cuedKey = "pp-pip-cued:" + owner; // news the student has already tapped Pip for
  const { tips, replies, status } = usePipInbox(userId);
  const [inbox, setInbox] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Phones: the back gesture closes Pip instead of leaving the page (8 Dec).
  useBackCloses(open, () => setOpen(false), "pip");
  const [flash, setFlash] = useState<PipMood | null>("wave"); // a short reaction: wave, happy, wink…
  const [speaking, setSpeaking] = useState(false);
  const [level, setLevel] = useState(0); // loudness of Pip's voice, for its mouth
  const [voice, setVoice] = useState<VoiceName>(DEFAULT_VOICE);
  const [voiceMenu, setVoiceMenu] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [hearing, setHearing] = useState<number | null>(null); // which reply is being read out
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const playing = useRef<Playback | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const sayTicket = useRef(0);
  const clips = useRef(new Map<string, ArrayBuffer>());
  const inboxList = useRef<HTMLDivElement>(null);
  const params = useSearchParams();
  const [tour, setTour] = useState<number | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [bubble, setBubble] = useState<Tip | Notice | null>(null);
  const [cued, setCued] = useState<string[]>([]);

  // A reaction for a moment, then back to normal.
  function react(m: PipMood, ms = 1300) {
    setFlash(m);
    setTimeout(() => setFlash((f) => (f === m ? null : f)), ms);
  }
  useEffect(() => {
    const t = setTimeout(() => setFlash((f) => (f === "wave" ? null : f)), 2300);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const read = () => setSeen(readJson<string[]>(localStorage, seenKey, []));
    read();
    const changed = (event: StorageEvent) => { if (event.key === seenKey) read(); };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [seenKey]);

  // Notices: a screen says "your resume is read" (lib/pip-notice.ts) and Pip
  // pops up with it, even if you've moved to another screen since.
  useEffect(() => {
    setNotices(readJson<Notice[]>(sessionStorage, noticesKey, []));
    const on = (e: Event) => {
      const n = (e as CustomEvent<Notice>).detail;
      setNotices((all) => {
        const next = [n, ...all.filter((x) => x.id !== n.id)].slice(0, 10);
        sessionStorage.setItem(noticesKey, JSON.stringify(next));
        return next;
      });
      const here = window.location.pathname === n.href.split("?")[0];
      if (here) return; // you're already looking at it
      react("happy", 1300); // the dot and the wiggle on Pip do the rest
      // A long job you were told Pip would tell you about (8 Dec): Pip shows
      // it in a bubble straight away. Words only, never out loud.
      if (n.id.startsWith("done:")) setBubble(n);
    };
    window.addEventListener(NOTICE_EVENT, on);
    return () => window.removeEventListener(NOTICE_EVENT, on);
  }, [noticesKey]);

  const updates = [...replies, ...notices, ...tips];
  // Notifications read like a chat (8 Dec): newest at the bottom, so open
  // the list scrolled down to them.
  useEffect(() => {
    if (open && inbox && inboxList.current) inboxList.current.scrollTop = inboxList.current.scrollHeight;
  }, [open, inbox]);
  const unseen = updates.filter((t) => !seen.includes(t.id));
  const priority = unseen.find((t) => t.id.startsWith("reply:") || t.id.startsWith("new:"));
  const priorityId = priority?.id;
  const shownKey = "pp-pip-announced:" + owner;

  // New things wait on Pip's button (red dot, a small wiggle) until the student
  // taps it. Pip pops a box open by itself only for something that matters
  // (a reply from a business, or a new match), and at most once a session.
  useEffect(() => setCued(readJson<string[]>(sessionStorage, cuedKey, [])), [cuedKey]);
  const nudge = !open && tour === null && unseen.some((t) => !cued.includes(t.id));
  function clearNudge() {
    const next = [...new Set([...cued, ...unseen.map((t) => t.id)])].slice(-100);
    setCued(next);
    sessionStorage.setItem(cuedKey, JSON.stringify(next));
  }
  useEffect(() => {
    if (open || tour !== null || !priority) return;
    if (sessionStorage.getItem(poppedKey)) return;
    const announced = readJson<string[]>(localStorage, shownKey, []);
    if (announced.includes(priority.id)) return;
    const t = setTimeout(() => {
      sessionStorage.setItem(poppedKey, "1");
      localStorage.setItem(shownKey, JSON.stringify([...announced, priority.id].slice(-100)));
      setBubble(priority);
      react("wave", 2300);
    }, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priorityId, open, tour]);
  useEffect(() => {
    if (!bubble) return;
    const t = setTimeout(() => setBubble(null), 12_000);
    return () => clearTimeout(t);
  }, [bubble]);

  // "Added Python to your resume" (8 Dec, his ask): a small note at the top
  // of the screen after Pip adds skills, with a link to the resume.
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  async function addSkills(names: string[], tipId?: string) {
    const r = await addResumeSkills(names).catch(() => ({ ok: false, message: "That didn't save. Try again?", added: [] as string[] }));
    setToast({ text: r.message, ok: r.ok });
    if (r.ok) {
      if (tipId) markSeen([tipId]);
      react("happy");
      router.refresh();
    }
  }

  function markSeen(ids: string[]) {
    const next = [...new Set([...readJson<string[]>(localStorage, seenKey, []), ...ids])].slice(-100);
    setSeen(next);
    localStorage.setItem(seenKey, JSON.stringify(next));
  }

  // The tour: starts when an address ends in ?tour=pip (after setup, or
  // Settings > Replay the tour), and keeps its place while screens change.
  const [offer, setOffer] = useState(false);
  useEffect(() => {
    // After setup Pip asks first ("?tour=ask"); nothing starts on its own.
    if (params.get("tour") === "ask") {
      setOffer(true);
      // Tidy the address without a screen change (a router change would play
      // the page transition over the black screen).
      window.history.replaceState(null, "", path);
      return;
    }
    // After setup Pip already said hi there: "go" starts the tour at once,
    // "done" (Not now) just melts the black screen away.
    if (params.get("tour") === "go" || params.get("tour") === "done") {
      if (params.get("tour") === "go") {
        sessionStorage.setItem(TOUR_STEP, "0");
        setTour(0);
        setOpen(false);
      } else uncoverTour();
      window.history.replaceState(null, "", path);
      return;
    }
    // Settings > Replay the tour: also starts on Pip's black hello screen.
    if (params.get("tour") === "pip") {
      sessionStorage.removeItem(TOUR_STEP);
      setTour(null);
      setOpen(false);
      setOffer(true);
      // Tidy the address without a screen change (a router change would play
      // the page transition over the black screen).
      window.history.replaceState(null, "", path);
      return;
    }
    const saved = Number(sessionStorage.getItem(TOUR_STEP) ?? NaN);
    if (Number.isInteger(saved) && saved >= 0 && saved < TOUR.length) {
      setTour(saved);
      setOpen(false);
    }
  }, [params, path, router]);

  // Each stop: Pip shows its line as words that pop in, with a gesture
  // (6 Dec: no voice in the tour, it felt unreliable). The tour runs on
  // built-in example screens (tour-demo.tsx), so no step waits on loading.
  const step = tour === null ? null : TOUR[tour];
  // The example screens stay a moment after the tour ends, to fade out.
  const [demo, setDemo] = useState<{ screen: DemoScreen; part?: string; leaving: boolean } | null>(null);
  const shownScreen = step?.screen;
  const shownPart = step?.part;
  useEffect(() => {
    if (shownScreen) {
      setDemo({ screen: shownScreen, part: shownPart, leaving: false });
      return;
    }
    setDemo((d) => (d ? { ...d, leaving: true } : d));
    const t = setTimeout(() => setDemo(null), 600);
    return () => clearTimeout(t);
  }, [shownScreen, shownPart]);

  function goTour(next: number | null) {
    stopVoice();
    if (next === null || next < 0 || next >= TOUR.length) {
      sessionStorage.removeItem(TOUR_STEP);
      setTour(null);
      react("happy");
      return;
    }
    sessionStorage.setItem(TOUR_STEP, String(next));
    setTour(next);
  }

  // Keep the chat for this browser tab, and the mute choice for good.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(store) ?? "[]");
      if (Array.isArray(saved)) setMessages(saved.slice(-30));
      const v = localStorage.getItem(VOICE) ?? "";
      if (isVoice(v)) setVoice(v);
    } catch {}
  }, [store]);
  useEffect(() => {
    try {
      sessionStorage.setItem(store, JSON.stringify(messages.slice(-30)));
    } catch {}
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, store]);

  // A hello for this screen when Pip opens (no model call).
  useEffect(() => {
    if (!open || inbox || tour !== null) return;
    let gone = false;
    fetch(`/api/pip?screen=${encodeURIComponent(path)}`)
      .then((r) => r.json())
      .then((d: { greeting: string; signedIn: boolean }) => {
        if (gone) return;
        setSignedIn(d.signedIn);
        setMessages((m) => (m.some((x) => x.who === "pip" && x.text === d.greeting) ? m : [...m, { who: "pip", text: d.greeting }])); // the same hello once, not on every open
        react("happy");
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [open, inbox, path, tour]);

  useEffect(() => () => stopVoice(), []);
  // 8 Dec: Pip never makes a sound in a tab you're not looking at.
  useEffect(() => {
    const hidden = () => { if (document.hidden) stopVoice(); };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, []);

  function stopVoice() {
    sayTicket.current++;
    playing.current?.stop();
    playing.current = null;
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setSpeaking(false);
    setHearing(null);
    setLevel(0);
  }

  const hooks = { onStart: () => setSpeaking(true), onLevel: setLevel, onEnd: () => { setSpeaking(false); setHearing(null); } };

  // Pip's voice: Gemini's clip in the voice you picked, played a little
  // higher so Pip sounds small, with its mouth moving to the sound.
  // 8 Dec (his rule): Pip only speaks when you tap a speaker button,
  // never on its own, and never while this tab is hidden.
  async function say(line: string, tone: Tone, as: VoiceName = voice, index: number | null = null) {
    if (document.hidden) return;
    const ticket = ++sayTicket.current;
    const key = `${as}|${tone}|${line}`;
    const kept = clips.current.get(key);
    if (kept) {
      stopVoice();
      setHearing(index);
      playing.current = playClip(kept.slice(0), hooks);
      return;
    }
    try {
      const form = new FormData();
      form.set("intent", "voice");
      form.set("text", line);
      form.set("tone", tone);
      form.set("voice", as);
      const res = await fetch("/api/pip", { method: "POST", body: form });
      if (!res.ok) throw new Error();
      const data = await res.arrayBuffer();
      // Saved, so a second tap plays at once (playing uses up the copy).
      clips.current.set(key, data.slice(0));
      if (clips.current.size > 12) clips.current.delete(clips.current.keys().next().value!);
      if (ticket !== sayTicket.current) return; // you pressed stop while it loaded
      if (document.hidden) return setHearing(null); // you switched tabs while it loaded
      stopVoice();
      setHearing(index);
      playing.current = playClip(data, hooks);
    } catch {
      setHearing(null);
      // Gemini's voice is resting: Pip stays quiet and the words show as
      // usual (the browser's own voice sounded wrong for Pip).
    }
  }

  // Trying a voice: its recorded hello plays at once.
  async function tryVoice(v: VoiceName) {
    setVoice(v);
    localStorage.setItem(VOICE, v);
    stopVoice();
    try {
      const res = await fetch(`/pip/${v.toLowerCase()}-intro.mp3`);
      if (!res.ok) throw new Error();
      if (document.hidden) return;
      playing.current = playClip(await res.arrayBuffer(), hooks);
    } catch {
      say("Hi! I'm Pip. Is this voice okay?", "cheerful", v);
    }
  }

  // Pip reacts each time the pointer comes back after being away for a bit,
  // with a different reaction each time (a jump, a smile, a wink, a wave).
  const away = useRef(0);
  const lastReaction = useRef<PipMood | null>(null);
  function startle() {
    if (Date.now() - away.current < 1500 && lastReaction.current) return;
    const all: PipMood[] = ["startled", "happy", "wink", "wave", "look", "hum"];
    const choices = all.filter((r) => r !== lastReaction.current);
    const pick = lastReaction.current ? choices[Math.floor(Math.random() * choices.length)] : "startled";
    lastReaction.current = pick;
    react(pick, pick === "startled" ? 750 : 1300);
  }

  // While nothing is happening, Pip looks around, winks, gets sleepy or hums now and then.
  const idle = !recording && !busy && !speaking && !flash;
  useEffect(() => {
    if (!idle) return;
    const faces: PipMood[] = ["look", "wink", "sleepy", "hum", "look"];
    const t = setTimeout(() => react(faces[Math.floor(Math.random() * faces.length)], 2000), 6000 + Math.random() * 7000);
    return () => clearTimeout(t);
  }, [idle]);

  const mood: PipMood = recording ? "listening" : busy ? "thinking" : speaking ? "talking" : (flash ?? (nudge ? "thinking" : "idle"));

  async function send(input: { text: string } | { audio: Blob }) {
    if (busy) return;
    stopVoice();
    const history: Turn[] = messages.slice(-10).map((m) => ({ who: m.who, text: m.text }));
    const typed = "text" in input ? input.text.trim() : null;
    if (typed === "") return;
    if (typed) setMessages((m) => [...m, { who: "you", text: typed }]);
    setText("");
    if (!signedIn) {
      setMessages((m) => [...m, { who: "pip", text: "Sign in and I can help with your own work. Everything here is an example." }]);
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.set("intent", "talk");
    form.set("screen", path + (path === "/opportunities" ? window.location.search : ""));
    form.set("history", JSON.stringify(history));
    if (typed) form.set("text", typed);
    else if ("audio" in input) form.set("audio", input.audio, "clip.webm");
    try {
      const res = await fetch("/api/pip", { method: "POST", body: form });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setMessages((m) => [
        ...m,
        ...(typed ? [] : [{ who: "you" as const, text: d.heard || "(voice note)" }]),
        { who: "pip", text: d.reply, go: d.go, suggestions: d.suggestions, eventId: d.eventId, state: d.suggestions?.length ? "open" : undefined, action: d.action ?? null, tone: d.tone },
      ]);
      setBusy(false); // no speaking here: the reply is read out only if you tap its speaker
    } catch (e) {
      setBusy(false);
      setMessages((m) => [...m, { who: "pip", text: e instanceof Error && e.message ? e.message : "Oops, I couldn't think that through. Try again?" }]);
    }
  }

  async function toggleMic() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" });
        if (blob.size > 2000) send({ audio: blob });
      };
      recorder.current = r;
      stopVoice();
      r.start();
      setRecording(true);
      setTimeout(() => r.state === "recording" && r.stop(), 60_000); // one minute at most
    } catch {
      setMessages((m) => [...m, { who: "pip", text: "I can't hear you. Allow the microphone, or type instead." }]);
    }
  }

  async function approve(index: number, picked: Suggestion[]) {
    const msg = messages[index];
    if (!msg?.eventId || !picked.length) return;
    const form = new FormData();
    form.set("intent", "apply");
    form.set("event", msg.eventId);
    form.set("changes", JSON.stringify(picked.map((s) => s.change)));
    const res = await fetch("/api/pip", { method: "POST", body: form });
    const d = await res.json().catch(() => ({}));
    setMessages((m) => m.map((x, i) => (i === index ? { ...x, state: res.ok ? "saved" : "open" } : x)));
    if (res.ok) {
      react("happy");
      router.refresh();
    } else setMessages((m) => [...m, { who: "pip", text: d.error ?? "That didn't save. Try again?" }]);
  }

  // The button on an action card: save a listing or write its note.
  async function act(index: number, a: PipAction) {
    const form = new FormData();
    form.set("intent", "act");
    form.set("kind", a.kind);
    form.set("ref", a.ref);
    const res = await fetch("/api/pip", { method: "POST", body: form }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setMessages((m) => [
      ...m.map((x, i) => (i === index ? { ...x, action: null } : x)),
      res?.ok ? { who: "pip" as const, text: d.message ?? "Done.", note: d.note } : { who: "pip" as const, text: d.error ?? "That didn't work. Try again?" },
    ]);
    if (res?.ok) {
      react("happy");
      if (a.kind === "save_listing" || a.kind === "add_skills") router.refresh();
      if (a.kind === "add_skills") setToast({ text: d.message ?? "Added to your resume.", ok: true });
    }
  }

  if (path.startsWith("/p/") || path.startsWith("/team/")) return null;

  return (
    <>
      {toast && (
        <div role="status" className="pp-rise fixed inset-x-0 top-[max(4.5rem,calc(env(safe-area-inset-top)+3.5rem))] z-[60] mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold shadow-lg">
          {toast.ok ? <Check className="size-4 shrink-0 text-ok-ink" /> : <X className="size-4 shrink-0 text-destructive" />}
          <span className="min-w-0">{toast.text}</span>
          {toast.ok && (
            <Link href="/profile/resume" onClick={() => setToast(null)} className="shrink-0 text-xs underline underline-offset-4">
              See resume
            </Link>
          )}
        </div>
      )}
      {open && (
        <div
          role="dialog"
          aria-label="Pip, your assistant"
          className="pip-panel fixed right-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 flex max-h-[min(600px,calc(100dvh-8rem))] w-[min(400px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-border bg-[var(--nav)] backdrop-blur-xl lg:right-6 lg:bottom-28"
        >
          <header className="flex items-center gap-3 border-b border-border px-4 py-3">
            <PipFigure mood={mood} volume={level} size={40} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold leading-tight">Pip</p>
              <p className="text-xs text-muted-foreground">{recording ? "Listening…" : busy ? "Thinking…" : speaking ? "Talking…" : "Your Pipline helper"}</p>
            </div>
            <button
              type="button"
              aria-label="Choose Pip's voice"
              aria-expanded={voiceMenu}
              onClick={() => setVoiceMenu((v) => !v)}
              className={cn("press rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-foreground", voiceMenu && "bg-accent text-foreground")}
            >
              <AudioLines className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Close Pip"
              onClick={() => {
                if (tour !== null) goTour(null);
                setOpen(false);
              }}
              className="press rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </header>
          {voiceMenu && (
            <div role="radiogroup" aria-label="Pip's voice" className="flex gap-2 border-b border-border px-4 py-3">
              {VOICES.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  role="radio"
                  aria-checked={voice === v.name}
                  onClick={() => tryVoice(v.name)}
                  className={cn(
                    "press flex flex-1 flex-col items-start rounded-2xl border px-3 py-2 text-left",
                    voice === v.name ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/30",
                  )}
                >
                  <span className="text-[13px] font-bold">{v.name}</span>
                  <span className={cn("text-[11px] leading-tight", voice === v.name ? "text-background/75" : "text-muted-foreground")}>{v.note}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-2 border-b border-border px-4 py-2">
            {[false, true].map((showInbox) => (
              <button key={String(showInbox)} type="button" aria-pressed={inbox === showInbox}
                onClick={() => setInbox(showInbox)} className={cn("press rounded-full px-3 py-1.5 text-xs font-bold", inbox === showInbox ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>
                {showInbox ? `Notifications${unseen.length ? " (" + unseen.length + ")" : ""}` : "Chat"}
              </button>
            ))}
          </div>
          {inbox ? (
            <div ref={inboxList} className="min-h-32 overflow-y-auto px-4 py-3">
              {status && <p role="status" className="mb-2 text-xs text-muted-foreground">{status}</p>}
              {updates.length ? <>
                <TipList tips={updates} fresh={unseen.map(t => t.id)} onGo={(id) => { markSeen([id]); setOpen(false); }} onAdd={addSkills} />
                {/* 8 Dec (Aarryan): a real button, under the list. */}
                {unseen.length > 0 && (
                  <button type="button" onClick={() => { navigator.vibrate?.(8); markSeen(unseen.map(t => t.id)); }} className="press mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-border bg-card text-sm font-semibold hover:bg-muted">
                    <Check className="size-4" /> Mark all as read
                  </button>
                )}
              </> : !status && <p className="text-sm text-muted-foreground">{userId ? "You’re all caught up." : "Sign in to get updates for your pitches and opportunities."}</p>}
            </div>
          ) : (
            <>
              <div ref={list} className="flex min-h-40 flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4">
                {messages.map((m, i) => (
                  <div key={i} className={cn("flex flex-col gap-2", m.who === "you" ? "items-end" : "items-start")}>
                    <p
                      className={cn(
                        "max-w-[85%] rounded-2xl px-3.5 py-2 text-[14px] leading-snug",
                        m.who === "you" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-card shadow-sm",
                      )}
                    >
                      {m.text}
                    </p>
                    {m.who === "pip" && signedIn && (
                      <button
                        type="button"
                        aria-label={hearing === i ? "Stop reading this out" : "Read this out loud"}
                        onClick={() => {
                          if (hearing === i) { stopVoice(); return; }
                          stopVoice();
                          setHearing(i);
                          void say(m.text, m.tone ?? "cheerful", voice, i);
                        }}
                        className={cn("press -mt-1 ml-1 rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground", hearing === i && "text-foreground")}
                      >
                        {/* While the voice loads: a spinner, so the tap clearly did something. */}
                        {hearing === i ? (speaking ? <Square className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />) : <Volume2 className="size-3.5" />}
                      </button>
                    )}
                    {m.go && (
                      <Link
                        href={m.go}
                        onClick={() => setOpen(window.matchMedia("(min-width: 1024px)").matches)}
                        className="press inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold hover:border-foreground/30"
                      >
                        {PLACES[m.go].split(":")[0]} <ArrowRight className="size-3" />
                      </Link>
                    )}
                    {m.note && <NoteCard text={m.note} />}
                    {m.action && (
                      <ActionCard
                        a={m.action}
                        onLink={() => setOpen(window.matchMedia("(min-width: 1024px)").matches)}
                        onDo={() => act(i, m.action!)}
                        onSkip={() => setMessages((all) => all.map((x, j) => (j === i ? { ...x, action: null } : x)))}
                      />
                    )}
                    {m.suggestions && m.suggestions.length > 0 && (
                      <Cards
                        s={m.suggestions}
                        state={m.state ?? "open"}
                        onApprove={(picked) => approve(i, picked)}
                        onSkip={() => setMessages((all) => all.map((x, j) => (j === i ? { ...x, state: "skipped" } : x)))}
                      />
                    )}
                  </div>
                ))}
                {busy && (
                  <p className="w-fit rounded-2xl rounded-bl-md bg-card px-3.5 py-2 text-[14px] text-muted-foreground shadow-sm">
                    <span className="inline-flex gap-1">
                      <span className="animate-bounce">•</span>
                      <span className="animate-bounce [animation-delay:120ms]">•</span>
                      <span className="animate-bounce [animation-delay:240ms]">•</span>
                    </span>
                  </p>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send({ text });
                }}
                className="flex items-center gap-2 border-t border-border p-3"
              >
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={busy}
                  aria-label={recording ? "Stop and send" : "Talk to Pip"}
                  className={cn(
                    "press flex size-10 shrink-0 items-center justify-center rounded-full transition-colors",
                    recording ? "bg-destructive text-white" : "bg-primary-soft text-foreground hover:bg-accent",
                  )}
                >
                  {recording ? <Square className="size-4" /> : <Mic className="size-4" />}
                </button>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={2000}
                  placeholder={recording ? "Listening… press stop when done" : "Ask Pip anything"}
                  aria-label="Message Pip"
                  enterKeyHint="send"
                  disabled={recording}
                  className="h-10 min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-[14px] outline-none placeholder:text-muted-foreground focus:border-foreground/40"
                />
                <button
                  type="submit"
                  disabled={busy || !text.trim()}
                  aria-label="Send"
                  className="press flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
                >
                  <ArrowUp className="size-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {demo && <TourDemo screen={demo.screen} part={demo.part} leaving={demo.leaving} />}
      {step && (
        <TourFlyer
          index={tour!}
          total={TOUR.length}
          title={step.title}
          line={step.line}
          at={step.at}
          focus={step.focus}
          nextTitle={TOUR[tour! + 1]?.title}
          mood={TOUR_MOODS[tour! % TOUR_MOODS.length]}
          level={level}
          onBack={() => goTour(tour! - 1)}
          onNext={() => goTour(tour! + 1 < TOUR.length ? tour! + 1 : null)}
          onSkip={() => goTour(null)}
        />
      )}

      {offer && (
        <PipWelcome
          onYes={() => {
            // The tour starts underneath while the black screen melts away.
            goTour(0);
            setTimeout(() => setOffer(false), 1100);
          }}
          onNo={() => {
            setTimeout(() => setOffer(false), 1100);
            react("wave");
          }}
        />
      )}

      {bubble && !offer && !open && tour === null && (
        <div role="status" className="pip-panel fixed right-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 w-[min(300px,calc(100vw-1.5rem))] rounded-2xl rounded-br-md border border-border bg-card p-3.5 shadow-lg lg:right-8 lg:bottom-28">
          <button type="button" aria-label="Dismiss" onClick={() => { markSeen([bubble.id]); setBubble(null); }} className="press absolute top-2 right-2 rounded-full p-1 text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
          <p className="pr-5 text-[13px] font-bold leading-snug">{bubble.title}</p>
          <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{bubble.text}</p>
          {"learn" in bubble && bubble.learn?.length ? (
            <button type="button" onClick={() => { setBubble(null); setOpen(true); setInbox(true); }} className="press mt-2.5 inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground">
              <BookOpen className="size-3" /> Where can I learn it?
            </button>
          ) : (
            <Link href={bubble.href} onClick={() => { markSeen([bubble.id]); setBubble(null); }} className="press mt-2.5 inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground">
              {bubble.action} <ArrowRight className="size-3" />
            </Link>
          )}
        </div>
      )}

      <button
        type="button"
        onMouseEnter={startle}
        onMouseLeave={() => (away.current = Date.now())}
        onClick={() => {
          boop();
          setOpen(!open);
          setBubble(null);
          clearNudge();
          if (open) stopVoice();
          else {
            setInbox(unseen.length > 0);
            react("wave", 1300);
          }
        }}
        // Phones: Pip sits beside the bottom menu like a fourth button, so it never covers a screen.
        aria-label={open ? "Close Pip" : `Open Pip${unseen.length ? ", " + unseen.length + " unread notifications" : ""}`}
        aria-expanded={open}
        className={cn("press fixed right-1.5 bottom-[calc(env(safe-area-inset-bottom)+6px)] z-50 rounded-full p-1 transition-[transform,opacity] hover:border-foreground/25 lg:right-6 lg:bottom-6", step && "pointer-events-none scale-50 opacity-0")}
      >
        {/* Phones: a smaller Pip in the corner, the menu centred beside it. */}
        <span className="block origin-bottom-right max-lg:scale-[0.72]">
          <span className={cn("block origin-bottom", nudge && "pip-nudge")}>
            <PipFigure mood={mood} volume={level} size={60} />
          </span>
        </span>
        {!open && unseen.length > 0 && (
          <span className={cn("absolute top-0 right-0 flex size-5 items-center justify-center rounded-full bg-destructive text-[11px] font-bold text-white tabular-nums", nudge && "pip-dot-ping")}>{unseen.length}</span>
        )}
      </button>
    </>
  );
}

// One thing Pip offers to do. Links just open the place; save and write
// happen when you press the button.
function ActionCard({ a, onDo, onLink, onSkip }: { a: PipAction; onDo: () => Promise<void>; onLink: () => void; onSkip: () => void }) {
  const [busy, setBusy] = useState(false);
  const href = a.kind === "open_draft" ? `/pitch/${a.ref}` : a.kind === "find_businesses" ? "/search" : null;
  const cls = "press inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-40";
  return (
    <div className="w-[85%] rounded-2xl border border-border bg-card p-3 shadow-sm">
      <p className="text-[13px] font-semibold leading-snug">{a.label}</p>
      <div className="mt-2.5 flex gap-2">
        {href ? (
          <Link href={href} onClick={onLink} className={cls}>
            Open <ArrowRight className="size-3.5" />
          </Link>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onDo();
            }}
            className={cls}
          >
            <Check className="size-3.5" /> {busy ? (a.kind === "write_note" ? "Writing…" : a.kind === "add_skills" ? "Adding…" : "Saving…") : a.kind === "write_note" ? "Write it" : a.kind === "add_skills" ? "Add it" : "Save it"}
          </button>
        )}
        <button type="button" onClick={onSkip} className="press h-8 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:text-foreground">
          Not now
        </button>
      </div>
    </div>
  );
}

// An application note Pip wrote, with a Copy button.
function NoteCard({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="w-[85%] rounded-2xl border border-border bg-card p-3 shadow-sm">
      <p className="text-[13px] leading-relaxed whitespace-pre-line">{text}</p>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {}
        }}
        className="press mt-2 inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-xs font-semibold"
      >
        <Check className="size-3.5" /> {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

// Pip's suggestions: tick the ones to keep, then Approve.
function Cards({ s, state, onApprove, onSkip }: { s: Suggestion[]; state: "open" | "saved" | "skipped"; onApprove: (picked: Suggestion[]) => void; onSkip: () => void }) {
  const [keep, setKeep] = useState<boolean[]>(() => s.map(() => true));
  const [saving, setSaving] = useState(false);
  return (
    <div className="w-[85%] rounded-2xl border border-border bg-card p-3 shadow-sm">
      <p className="mb-2 text-xs font-bold text-muted-foreground">{state === "saved" ? "Saved" : state === "skipped" ? "Skipped" : "Pip suggests:"}</p>
      <ul className="flex flex-col gap-1.5">
        {s.map((x, i) => (
          <li key={i}>
            <label className={cn("flex cursor-pointer items-start gap-2 text-[13px] leading-snug", state !== "open" && "pointer-events-none opacity-60")}>
              <input type="checkbox" checked={keep[i]} onChange={() => setKeep((k) => k.map((v, j) => (j === i ? !v : v)))} className="mt-0.5 size-4 accent-[var(--primary)]" />
              {x.label}
            </label>
          </li>
        ))}
      </ul>
      {state === "open" && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={saving || !keep.some(Boolean)}
            onClick={async () => {
              setSaving(true);
              await onApprove(s.filter((_, i) => keep[i]));
              setSaving(false);
            }}
            className="press inline-flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-40"
          >
            <Check className="size-3.5" /> {saving ? "Saving…" : "Approve"}
          </button>
          <button type="button" onClick={onSkip} className="press h-8 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:text-foreground">
            Not now
          </button>
        </div>
      )}
    </div>
  );
}

// Pip's tips and notices at the top of its panel: new ones first. A skill
// tip leads with "Where can I learn it?"; adding it to your profile is second.
function TipList({ tips, fresh, onGo, onAdd }: { tips: (Tip | Notice)[]; fresh: string[]; onGo: (id: string) => void; onAdd: (names: string[], tipId: string) => Promise<void> }) {
  // Oldest at the top, newest at the bottom (8 Dec): read ones first, then
  // the new ones under them, each group oldest first.
  const ordered = [...tips.filter((t) => !fresh.includes(t.id)).reverse(), ...tips.filter((t) => fresh.includes(t.id)).reverse()];
  return (
    <section className="mb-1 flex flex-col gap-2">
      {ordered.map((t) => (
        <TipCard key={t.id} t={t} isNew={fresh.includes(t.id)} onGo={() => onGo(t.id)} onAdd={(names) => onAdd(names, t.id)} />
      ))}
    </section>
  );
}

function TipCard({ t, isNew, onGo, onAdd }: { t: Tip | Notice; isNew: boolean; onGo: () => void; onAdd: (names: string[]) => Promise<void> }) {
  const [learning, setLearning] = useState(false);
  const [adding, setAdding] = useState(false);
  const learn = "learn" in t ? t.learn : undefined;
  return (
    // New ones get a soft shade so they stand apart from the read ones.
    <div className={cn("rounded-2xl border p-3", isNew ? "border-foreground/15 bg-muted" : "border-border bg-card")}>
      <p className="flex items-start gap-1.5 text-[13px] font-bold leading-snug">
        {isNew && <span className="mt-1 size-2 shrink-0 rounded-full bg-destructive" aria-label="New" />}
        {t.title}
      </p>
      <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{t.text}</p>
      {learn?.length ? (
        <>
          {learning && (
            <ul className="mt-2 flex flex-col gap-2 rounded-xl bg-muted p-2.5">
              {learn.map((skill) => (
                <li key={skill}>
                  <p className="text-xs font-bold">{skill}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {learnLinks(skill).map((l) => (
                      <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="press inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold hover:border-foreground/30">
                        {l.label} <ExternalLink className="size-3" />
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" aria-expanded={learning} onClick={() => setLearning((v) => !v)} className="press inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
              <BookOpen className="size-3" /> {learning ? "Hide where to learn" : "Where can I learn it?"}
            </button>
            {/* Adds the skills to your resume right here (8 Dec); it used to only open Profile. */}
            <button
              type="button"
              disabled={adding}
              onClick={async () => {
                setAdding(true);
                await onAdd(learn);
                setAdding(false);
              }}
              className="press text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
            >
              {adding ? "Adding…" : t.action}
            </button>
          </div>
        </>
      ) : (
        <Link href={t.href} onClick={onGo} className="press mt-2 inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-foreground/30">
          {t.action} <ArrowRight className="size-3" />
        </Link>
      )}
    </div>
  );
}
