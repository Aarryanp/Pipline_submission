"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { NOTIFY_CHANGED } from "@/components/pip/use-pip-inbox";
import { Monitor, Moon, Sun, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FEEL_KEY, feelOn } from "@/components/tap-feel";
import { deleteAccount, disconnectGmail, saveNotify, type Notify } from "./actions";

// Notifications: three switches, saved as soon as you flip one.
export function NotifySwitches({ initial, signedIn }: { initial: Notify; signedIn: boolean }) {
  const [n, setN] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const rows: { key: keyof Notify; label: string; hint: string }[] = [
    { key: "replies", label: "A business replies", hint: "When Pip finds a reply to a pitch." },
    { key: "matches", label: "New strong matches", hint: "New hackathons, internships and jobs that fit your profile." },
    { key: "deadlines", label: "Deadlines coming up", hint: "When an opportunity or a joined event is close to its deadline." },
  ];
  const flip = (key: keyof Notify) => {
    const next = { ...n, [key]: !n[key] };
    setN(next);
    if (!signedIn) return setMsg("Sign in to save this.");
    start(async () => {
      const result = await saveNotify(next);
      setMsg(result.message);
      if (result.ok) window.dispatchEvent(new Event(NOTIFY_CHANGED));
      else setN(n);
    });
  };
  return (
    <>
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">{r.label}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{r.hint}</p>
          </div>
          <button
            type="button"
            role="switch"
            disabled={saving || !signedIn}
            aria-checked={n[r.key]}
            aria-label={r.label}
            onClick={() => flip(r.key)}
            className={cn("hit relative h-7 w-12 shrink-0 rounded-full transition-colors", n[r.key] ? "bg-primary" : "bg-input")}
          >
            <span className={cn("absolute top-1 left-1 size-5 rounded-full bg-card shadow transition-transform", n[r.key] && "translate-x-5")} />
          </button>
        </div>
      ))}
      {msg && <p className="px-5 pb-3 text-sm text-muted-foreground">{msg}</p>}
    </>
  );
}

// Appearance: light, dark, or follow the device. Remembered on this device.
type Mode = "light" | "dark" | "device";
const readMode = (): Mode => {
  try {
    return (localStorage.getItem("pp-theme") as "light" | "dark" | null) ?? "device";
  } catch {
    return "device";
  }
};
const noop = () => () => {};
function applyMode(m: Mode) {
  const theme = m === "device" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : m;
  document.documentElement.dataset.theme = theme;
  try {
    if (m === "device") localStorage.removeItem("pp-theme");
    else localStorage.setItem("pp-theme", m);
  } catch {}
}

export function ThemePicker() {
  const stored = useSyncExternalStore(noop, readMode, () => "device" as Mode);
  const [picked, setPicked] = useState<Mode | null>(null);
  const mode = picked ?? stored;
  const pick = (m: Mode) => {
    setPicked(m);
    applyMode(m);
  };
  const opts = [
    { m: "light" as const, label: "Light", icon: Sun },
    { m: "dark" as const, label: "Dark", icon: Moon },
    { m: "device" as const, label: "Device", icon: Monitor },
  ];
  return (
    <div role="radiogroup" aria-label="Look" className="flex rounded-full border border-border p-1">
      {opts.map(({ m, label, icon: Icon }) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          onClick={() => pick(m)}
          className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-muted-foreground", mode === m && "bg-primary text-primary-foreground")}
        >
          <Icon className="size-3.5" /> {label}
        </button>
      ))}
    </div>
  );
}

// Tap feel (buzz + quiet tick): on unless turned off here. Saved on this device.
export function FeelSwitch() {
  const stored = useSyncExternalStore(noop, feelOn, () => true);
  const [picked, setPicked] = useState<boolean | null>(null);
  const on = picked ?? stored;
  const flip = () => {
    const next = !on;
    setPicked(next);
    try {
      if (next) localStorage.removeItem(FEEL_KEY);
      else localStorage.setItem(FEEL_KEY, "off");
    } catch {}
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Tap feel"
      onClick={flip}
      className={cn("hit relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-primary" : "bg-input")}
    >
      <span className={cn("absolute top-1 left-1 size-5 rounded-full bg-card shadow transition-transform", on && "translate-x-5")} />
    </button>
  );
}

// Delete account: asks first, and the student must type DELETE.
export function DeleteAccount({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="press-soft flex w-full items-center gap-3 px-5 py-4 text-left text-sm font-semibold text-destructive hover:bg-accent">
        <Trash2 className="size-4" /> Delete my account and all my data
      </button>
    );
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <p className="text-[15px] font-semibold text-destructive">Delete everything?</p>
      <p className="text-sm text-muted-foreground">
        This removes your profile, resume, photo, every business and pitch, and your saved opportunities. Company pages you made stop working. It can&apos;t be undone.
      </p>
      <label className="text-sm font-medium" htmlFor="confirm-delete">
        Type DELETE to confirm
      </label>
      <input id="confirm-delete" value={word} onChange={(e) => setWord(e.target.value)} className="h-11 rounded-xl border bg-card px-3 text-[16px]" autoComplete="off" />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="destructive"
          disabled={word !== "DELETE" || pending || !signedIn}
          onClick={() =>
            start(async () => {
              const r = await deleteAccount();
              if (!r.ok) return setMsg(r.message);
              forgetThisBrowser();
              // A full page load, so nothing from the old account stays in memory.
              window.location.replace("/welcome");
            })
          }
        >
          {pending ? "Deleting…" : "Delete forever"}
        </Button>
        <Button type="button" variant="outline" onClick={() => { setOpen(false); setWord(""); setMsg(null); }}>
          Cancel
        </Button>
      </div>
      {!signedIn && <p className="text-sm text-muted-foreground">Sign in to delete an account.</p>}
      {msg && <p className="text-sm text-destructive">{msg}</p>}
    </div>
  );
}

// Settings > Sending > Gmail. Connect goes to Google (a full page change,
// not an in-app link); Disconnect forgets the token. After Google sends the
// student back, ?gmail=... says how it went.
const GMAIL_NOTES: Record<string, { ok: boolean; text: string }> = {
  "reply-alerts": { ok: true, text: "Gmail connected. Pip can now check your pitch conversations for replies." },
  connected: { ok: true, text: "Gmail connected. Approved emails now go from your address." },
  refused: { ok: false, text: "You didn't allow sending, so Gmail isn't connected." },
  "no-send": { ok: false, text: "Tick \"Send email on your behalf\" on Google's screen, then try again." },
  expired: { ok: false, text: "That took too long. Press Connect Gmail again." },
  failed: { ok: false, text: "Google didn't finish connecting. Try again in a minute." },
  "not-set-up": { ok: false, text: "Gmail sending isn't set up on this server yet (Google keys missing)." },
};

export function GmailControl({ email, replyAccess, signedIn }: { email: string | null; replyAccess: boolean; signedIn: boolean }) {
  const params = useSearchParams();
  const note = GMAIL_NOTES[params.get("gmail") ?? ""];
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1.5">
      {email ? (
        <div className="flex items-center gap-2">
          <Badge variant="replied">Connected</Badge>
          <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => setResult((await disconnectGmail()).message))}>
            {pending ? "Disconnecting…" : "Disconnect"}
          </Button>
        </div>
      ) : (
        <a href={signedIn ? "/api/gmail/connect" : "/sign-in"} className={buttonVariants()}>
          Connect Gmail
        </a>
      )}
      {signedIn && !replyAccess && (
        <a className="text-right text-sm font-semibold underline" href="/api/gmail/connect?replies=1">Allow Gmail reply alerts</a>
      )}
      {signedIn && <p className="max-w-64 text-right text-xs text-muted-foreground">{replyAccess ? "Reply checking is connected." : "Allow header access so Pip can detect replies to emails you sent through Pipline."}</p>}
      {(result || note) && <p className={cn("max-w-[220px] text-right text-xs", result ? "text-muted-foreground" : note?.ok ? "text-ok-ink" : "text-destructive")}>{result ?? note?.text}</p>}
    </div>
  );
}

// After deleting the account: forget everything this browser kept for it
// (Pip's chat, tips and notices, the tour, folded sections). Only the light
// or dark choice stays.
function forgetThisBrowser() {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of Object.keys(store)) if (key.startsWith("pp-") && key !== "pp-theme") store.removeItem(key);
  }
}
