"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Mail, RotateCcw, Send, Undo2, X } from "lucide-react";
import { ApprovedSheet } from "./approved-sheet";
import { checkEmail } from "@/lib/pitch-rules";
import type { PitchDetail, PitchStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { niceName } from "@/lib/business-filter";
import { approvePitch, markSentByHand, saveDraft, sendApproved, skipPitch, unskipPitch, type ActionResult } from "./actions";
import { OpenInMail } from "@/components/open-in-mail";
import { mentionsLead } from "@/lib/lead-problem";
import type { Finding } from "@/lib/types";
import { runJob, useJob } from "@/lib/bg-jobs";

type Props = {
  id: string;
  sample: boolean;
  status: PitchStatus;
  contact: PitchDetail["contact"];
  initial: { subject: string; body: string; personalLine: string };
  // Inside the Clients inbox: no card frame around it.
  bare?: boolean;
  // Gmail connected in Settings: Approve sends it from Pipline. Otherwise
  // (8 Dec) the email opens in your own Gmail or mail app and you send it there.
  gmail?: boolean;
  // The main problem shown in Clients. Older drafts sometimes pitched another
  // one (8 Dec); then a note offers to rewrite the email around it.
  lead?: Finding | null;
};

// Approve and Skip wait 5 seconds before they happen, with an Undo button
// (7 Dec). The wait lives here, outside the screen, so it still finishes if
// you open another page; Undo cancels it.
export const HOLD_MS = 5000;
export const holds = new Map<string, { what: "send" | "skip"; until: number; cancel: () => void }>();
export function hold(id: string, what: "send" | "skip"): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      holds.delete(id);
      resolve(true);
    }, HOLD_MS);
    holds.set(id, {
      what,
      until: Date.now() + HOLD_MS,
      cancel: () => {
        clearTimeout(t);
        holds.delete(id);
        resolve(false);
      },
    });
  });
}

// Your edits are kept in this browser as you type and saved to your account
// a moment after you stop, so switching business or leaving never loses them.
const LOCAL = (id: string) => `pp-draft:${id}`;
const forget = (id: string) => {
  try {
    localStorage.removeItem(LOCAL(id));
  } catch {}
};

// The email half of Pitch review. The rule checks run on every keystroke,
// and Approve stays off until they all pass.
export function EmailEditor({ id, sample, status, contact, initial, bare, gmail = false, lead = null }: Props) {
  const router = useRouter();
  const [subject, setSubject] = useState(initial.subject);
  const [body, setBody] = useState(initial.body);
  const [personalLine, setPersonalLine] = useState(initial.personalLine);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [approved, setApproved] = useState<null | { sample: boolean; sent?: boolean; message?: string }>(null);

  const checks = checkEmail(body);
  const allOk = checks.every((c) => c.ok);
  const editable = status === "draft";
  const draft = { subject, body, personalLine };

  // Bring back edits this browser kept but the account doesn't have yet.
  const restored = useRef(false);
  useEffect(() => {
    if (!editable || sample) return;
    try {
      const kept = JSON.parse(localStorage.getItem(LOCAL(id)) || "null") as typeof draft | null;
      if (kept && typeof kept.body === "string") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSubject(kept.subject);
        setBody(kept.body);
        setPersonalLine(kept.personalLine ?? "");
      }
    } catch {}
    restored.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // Keep each change, then save it quietly 1.5 s after the last key.
  const [savedNote, setSavedNote] = useState<"saving" | "saved" | null>(null);
  useEffect(() => {
    if (!editable || sample || !restored.current) return;
    const same = subject === initial.subject && body === initial.body && personalLine === initial.personalLine;
    try {
      if (same) localStorage.removeItem(LOCAL(id));
      else localStorage.setItem(LOCAL(id), JSON.stringify({ subject, body, personalLine }));
    } catch {}
    if (same) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSavedNote("saving");
    const t = setTimeout(() => {
      saveDraft(id, { subject, body, personalLine }, true)
        .then((r) => setSavedNote(r.ok ? "saved" : null))
        .catch(() => setSavedNote(null));
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, body, personalLine]);

  // The 5-second wait after Approve or Skip, shown as a countdown with Undo.
  const [waiting, setWaiting] = useState<null | { what: "send" | "skip"; left: number }>(null);
  useEffect(() => {
    if (!waiting) return;
    const tick = setInterval(() => {
      const h = holds.get(id);
      if (!h) return setWaiting(null);
      setWaiting((w) => (w ? { ...w, left: Math.max(1, Math.ceil((h.until - Date.now()) / 1000)) } : w));
    }, 250);
    return () => clearInterval(tick);
  }, [waiting, id]);
  // Came back while a wait is still running: show its Undo again.
  useEffect(() => {
    const h = holds.get(id);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (h) setWaiting({ what: h.what, left: Math.max(1, Math.ceil((h.until - Date.now()) / 1000)) });
  }, [id]);
  const undo = () => {
    holds.get(id)?.cancel();
    setWaiting(null);
  };

  // Sending and saving run outside this screen (lib/bg-jobs.ts), so they
  // finish even if you open another page, and the answer is here when you're back.
  const job = useJob<ActionResult & { sent?: boolean }>(`pitch:${id}`);
  const busy = pending || job.running;
  const shown = result ?? job.result ?? null;

  const byHand = !gmail && !sample;
  const [rewriting, setRewriting] = useState(false);
  const offTopic = editable && !sample && Boolean(lead) && !mentionsLead(body, lead ?? null);
  async function rewrite() {
    setRewriting(true);
    setResult(null);
    try {
      const res = await fetch("/api/agent/redraft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pitchId: id, tone: "friendly" }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.body) throw new Error(j.error || "Couldn't rewrite it. Try again in a minute.");
      setSubject(j.subject || subject);
      setBody(j.body);
    } catch (e) {
      setResult({ ok: false, message: e instanceof Error ? e.message : "Couldn't rewrite it." });
    } finally {
      setRewriting(false);
    }
  }
  const [opened, setOpened] = useState(false);
  function markSent() {
    navigator.vibrate?.(12);
    startTransition(async () => {
      const r = await runJob(`pitch:${id}`, { label: "Saving…", href: `/pitch/${id}` }, () => markSentByHand(id, draft));
      if (!r) return;
      if (r.ok) {
        forget(id);
        setOpened(false);
        setApproved({ sample: false, sent: true, message: r.message });
      } else setResult(r);
    });
  }
  // After opening it in their mail: one tap to say it went.
  const sentCheck = opened && (
    <div role="status" className="pp-rise flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
      <span className="min-w-0 flex-1">Sent it? Mark it here so follow-ups can start.</span>
      <Button size="sm" disabled={busy} onClick={markSent}>
        <Check /> {busy ? "Saving…" : "Yes, I sent it"}
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => setOpened(false)}>
        Not yet
      </Button>
    </div>
  );
  const mail = { to: contact?.email ?? "", subject, body };

  function approve() {
    // A tiny buzz on phones that support it, like a native confirm.
    navigator.vibrate?.(12);
    if (sample) {
      setApproved({ sample: true });
      return;
    }
    setResult(null);
    setWaiting({ what: "send", left: 5 });
    startTransition(async () => {
      const r = await runJob(
        `pitch:${id}`,
        { label: "Sending your email…", href: `/pitch/${id}`, done: (x) => (x.undone ? null : { title: x.ok ? "Email approved" : "The email wasn't sent", text: x.message ?? (x.ok ? "Done." : "Open it to see why.") }) },
        async (): Promise<ActionResult> => ((await hold(id, "send")) ? approvePitch(id, draft) : { ok: true, undone: true, message: "Not sent. It's still a draft." }),
      );
      setWaiting(null);
      if (!r) return;
      if (r.undone) setResult(r);
      else if (r.ok) {
        forget(id);
        setApproved({ sample: false, sent: r.sent, message: r.message });
      } else setResult(r);
    });
  }

  function skip() {
    if (sample) return run(() => skipPitch(id));
    setResult(null);
    setWaiting({ what: "skip", left: 5 });
    startTransition(async () => {
      const r = await runJob(`pitch:${id}`, { label: "Skipping…", href: `/pitch/${id}` }, async (): Promise<ActionResult> => ((await hold(id, "skip")) ? skipPitch(id) : { ok: true, undone: true, message: "Not skipped." }));
      setWaiting(null);
      if (!r) return;
      setResult(r);
      if (r.ok && !r.undone) {
        forget(id);
        router.push("/pipeline");
      }
    });
  }

  function run(action: () => Promise<ActionResult>, after?: () => void) {
    if (sample) {
      setResult({ ok: true, message: "Sample data: nothing was saved or sent." });
      return;
    }
    startTransition(async () => {
      const r = await runJob(`pitch:${id}`, { label: "Saving your email…", href: `/pitch/${id}` }, action);
      if (!r) return;
      setResult(r);
      if (r.ok) after?.();
    });
  }

  return (
    <>
    {/* Looks like an email being written: To and Subject lines, then the
        message, then the rule checks and the buttons. */}
    <section className={cn("settle h-fit overflow-hidden rounded-card border border-border bg-card", !bare && "shadow-card")} style={{ "--i": 2 } as React.CSSProperties}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <Mail className="size-4 text-muted-foreground" /> Email draft
        </h3>
        {!editable && <Badge variant={status === "replied" ? "replied" : "waiting"}>{status}</Badge>}
      </div>
      <div className="flex items-baseline gap-3 border-b border-border px-4 py-2.5 text-sm">
        <span className="w-14 shrink-0 text-muted-foreground">To</span>
        {contact?.email ? (
          <span className="min-w-0">
            {contact.name && <span className="font-semibold">{niceName(contact.name)}{contact.role ? `, ${contact.role}` : ""} </span>}
            <span className="text-muted-foreground [overflow-wrap:anywhere]">&lt;{contact.email}&gt;</span>
            {contact.source && <span className="block text-xs text-muted-foreground">Found on their {contact.source.toLowerCase()}</span>}
          </span>
        ) : (
          <span className="text-destructive">No contact email found yet</span>
        )}
      </div>
      <label className="flex items-center gap-3 border-b border-border px-4 py-1 text-sm">
        <span className="w-14 shrink-0 text-muted-foreground">Subject</span>
        <input
          id="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={!editable || busy}
          className="h-9 min-w-0 flex-1 bg-transparent font-semibold outline-none disabled:opacity-80"
        />
      </label>
      {offTopic && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-mark/15 px-4 py-2.5 text-sm">
          <span className="min-w-0 flex-1">This email doesn&apos;t mention the main problem: <b>{lead!.problem.toLowerCase()}</b>.</span>
          <Button size="sm" variant="secondary" disabled={rewriting || busy} onClick={rewrite}>
            <RotateCcw /> {rewriting ? "Rewriting…" : "Rewrite it"}
          </Button>
        </div>
      )}
      <textarea
        id="body"
        aria-label="Message"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        disabled={!editable || busy}
        className="block min-h-60 w-full resize-y bg-transparent px-4 py-4 text-[14.5px] leading-relaxed outline-none disabled:opacity-80 max-lg:[field-sizing:content] lg:min-h-80 lg:text-[15px]"
      />

      <div className="flex flex-col gap-4 border-t border-border bg-muted/40 px-4 py-4">
        {/* The pitch rules, checked as you type. */}
        <ul className="flex flex-wrap gap-1.5 text-[13px]">
          {checks.map((c) => (
            <li key={c.label} className={cn("flex items-center gap-1 rounded-full border px-2.5 py-1", c.ok ? "border-border bg-card" : "border-destructive/40 bg-destructive-soft text-destructive")}>
              {c.ok ? <Check className="size-3.5 text-ok-ink" strokeWidth={3} /> : <X className="size-3.5" />}
              {c.label}
              {c.detail && <span className="text-muted-foreground">· {c.detail}</span>}
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="personal">Your personal line (optional)</Label>
          <Input
            id="personal"
            placeholder="Something only you know is true, e.g. “I've been a patient here.”"
            value={personalLine}
            onChange={(e) => setPersonalLine(e.target.value)}
            disabled={!editable || busy}
          />
          <p className="text-xs text-muted-foreground">
            Before you approve: would you say this to their face?
            {savedNote && <span className="ml-1.5 text-muted-foreground/80">· {savedNote === "saving" ? "Saving…" : "Saved"}</span>}
          </p>
        </div>

        {shown && (
          <p className={cn("pp-rise rounded-xl px-4 py-2.5 text-sm", shown.ok ? "bg-ok-soft text-ok-ink" : "bg-destructive/10 text-destructive")}>
            {shown.message}
          </p>
        )}

        {status === "approved" && byHand && (
          <>
            {sentCheck}
            <OpenInMail mail={mail} disabled={busy || !contact?.email} onOpen={() => setOpened(true)} />
          </>
        )}

        {status === "approved" && !sample && !byHand && (
          // Approved before Gmail was connected (or over the daily limit).
          <Button size="lg" className="self-start" disabled={busy} onClick={() => run(() => sendApproved(id), () => router.refresh())}>
            <Send /> {busy ? "Sending…" : "Send now"}
          </Button>
        )}

        {waiting && (
          <div role="status" className="pp-rise flex items-center gap-3 rounded-full bg-primary py-1.5 pr-1.5 pl-4 text-sm font-semibold text-primary-foreground">
            <span className="flex-1">{waiting.what === "send" ? `Sending in ${waiting.left} s` : `Skipping in ${waiting.left} s`}</span>
            <button type="button" onClick={undo} className="press flex h-9 items-center gap-1.5 rounded-full bg-primary-foreground px-4 text-primary">
              <Undo2 className="size-4" /> Undo
            </button>
          </div>
        )}

        {status === "skipped" && !sample && (
          <Button variant="outline" className="self-start" disabled={busy} onClick={() => run(() => unskipPitch(id), () => router.refresh())}>
            <RotateCcw /> Bring back to drafts
          </Button>
        )}

        {editable && !waiting && byHand && (
          <>
            {sentCheck}
            <div className="flex flex-wrap items-center gap-2">
              <OpenInMail mail={mail} disabled={!allOk || busy || !contact?.email} onOpen={() => setOpened(true)} className="max-lg:w-full max-lg:[&>button]:flex-1" />
              <Button variant="secondary" size="lg" disabled={busy} onClick={() => run(() => saveDraft(id, draft))}>
                Save
              </Button>
              <Button variant="ghost" size="lg" disabled={busy} onClick={skip}>
                Skip
              </Button>
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">It opens ready to go in your own email. You press Send there.</p>
          </>
        )}

        {editable && !waiting && !byHand && (
          // Phone: one pill of buttons under the email (not floating, so it
          // never covers the boxes above it).
          <div className="flex flex-nowrap items-center gap-1.5 lg:flex-wrap max-lg:-mx-1 max-lg:rounded-full max-lg:border max-lg:border-border max-lg:bg-card max-lg:p-1.5 lg:gap-2">
            <Button
              size="lg"
              className="min-w-0 flex-1 max-lg:h-11 max-lg:rounded-full max-lg:px-3 max-lg:text-[14px] lg:flex-none"
              disabled={!allOk || busy || !contact?.email}
              onClick={approve}
            >
              <Send /> {busy ? "Approving…" : <><span className="lg:hidden">Approve &amp; send</span><span className="max-lg:hidden">Approve and send</span></>}
            </Button>
            <Button variant="secondary" size="lg" className="max-lg:h-11 max-lg:rounded-full max-lg:px-4 max-lg:text-[14px]" disabled={busy} onClick={() => run(() => saveDraft(id, draft))}>
              Save
            </Button>
            <Button variant="ghost" size="lg" className="max-lg:h-11 max-lg:rounded-full max-lg:px-3 max-lg:text-[14px] lg:ml-auto" disabled={busy} onClick={skip}>
              Skip
            </Button>
          </div>
        )}
      </div>
    </section>
    {approved && (
      <ApprovedSheet
        sample={approved.sample}
        sent={approved.sent}
        message={approved.message}
        company={contact?.name ?? null}
        onDone={() => {
          setApproved(null);
          if (!approved.sample) router.refresh();
          router.push("/pipeline", { transitionTypes: ["nav-back"] });
        }}
      />
    )}
    </>
  );
}
