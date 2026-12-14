"use client";

import { useEffect, useState } from "react";
import { BellRing, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pushState, turnOff, turnOn, type PushState } from "@/lib/push-client";

// Settings > Notifications > Phone alerts: one switch, plus a short line when
// this phone can't have alerts yet (iPhone in Safari, or blocked).
export function PushSwitch({ signedIn }: { signedIn: boolean }) {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    pushState().then(setState, () => setState("unsupported"));
  }, []);

  const flip = async () => {
    if (!signedIn) return setMsg("Sign in to turn this on.");
    // The slider moves at once; the saving happens behind it, and it slides
    // back only if that fails.
    const was = state;
    setState(was === "on" ? "off" : "on");
    setBusy(true);
    setMsg(null);
    if (was === "on") setState(await turnOff());
    else {
      const r = await turnOn();
      setState(r.state);
      if (r.message) setMsg(r.message);
    }
    setBusy(false);
  };

  const note =
    state === "ios-install" ? (
      <>
        On iPhone, alerts only work in the installed app. In Safari, tap <Share className="mx-0.5 inline size-4 align-[-3px]" /> Share, then “Add to Home Screen”, and turn this on from there.
      </>
    ) : state === "blocked" ? (
      "Alerts are blocked for Pipline. Allow them in your browser or phone settings, then come back."
    ) : state === "unsupported" ? (
      "This browser can't show alerts. Try Chrome, or the installed app."
    ) : (
      msg
    );
  const canFlip = state === "on" || state === "off";

  return (
    <div className="px-5 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">Phone alerts</p>
          <p className="mt-0.5 text-sm text-muted-foreground">Get these on this phone or computer, even when Pipline is closed. Once a day at most.</p>
        </div>
        {canFlip && (
          <button
            type="button"
            role="switch"
            disabled={busy}
            aria-checked={state === "on"}
            aria-label="Phone alerts"
            onClick={flip}
            className={cn("hit relative h-7 w-12 shrink-0 rounded-full transition-colors", state === "on" ? "bg-primary" : "bg-input")}
          >
            <span className={cn("absolute top-1 left-1 size-5 rounded-full bg-card shadow transition-transform", state === "on" && "translate-x-5")} />
          </button>
        )}
      </div>
      {note && <p className="mt-2 text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

// The ask on Home. Never on the first day: it shows from the second day the
// student opens Home, only if alerts are possible here and not decided yet.
// "Not now" hides it for two weeks.
const DAYS = "pp-days";
const LATER = "pp-push-later";

export function PushAsk() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let days: string[] = [];
    try {
      const today = new Date().toLocaleDateString("en-CA");
      days = JSON.parse(localStorage.getItem(DAYS) ?? "[]") as string[];
      if (!days.includes(today)) days = [...days, today].slice(-5);
      localStorage.setItem(DAYS, JSON.stringify(days));
      if (Date.now() < Number(localStorage.getItem(LATER) ?? 0)) return;
    } catch {
      return;
    }
    if (days.length < 2 || !("Notification" in window) || Notification.permission !== "default") return;
    pushState().then((s) => setShow(s === "off"), () => {});
  }, []);

  if (!show) return null;
  const later = () => {
    try {
      localStorage.setItem(LATER, String(Date.now() + 14 * 86_400_000));
    } catch {}
    setShow(false);
  };
  const yes = async () => {
    setBusy(true);
    const r = await turnOn();
    setBusy(false);
    if (r.state === "on" || r.state === "blocked") setShow(false);
    else later();
  };

  return (
    <div className="settle mb-5 flex items-center gap-4 rounded-card border border-border bg-card p-4 sm:p-5">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted">
        <BellRing className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-bold">Get phone alerts?</p>
        <p className="text-sm text-muted-foreground">When a draft is ready, a deadline is close, or a good match shows up.</p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={yes} disabled={busy}>
            Turn on
          </Button>
          <Button size="sm" variant="ghost" onClick={later}>
            Not now
          </Button>
        </div>
      </div>
      <button type="button" onClick={later} aria-label="Close" className="hit self-start text-muted-foreground hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}
