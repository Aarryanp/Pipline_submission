"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellOff, Check, Clock, MessageSquareReply, RotateCcw, Send, Sparkles, Undo2, X } from "lucide-react";
import { checkEmail, SHORT_LIMITS } from "@/lib/pitch-rules";
import type { PitchDetail } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { runJob } from "@/lib/bg-jobs";
import { hold, holds } from "./email-editor";
import type { ActionResult } from "./actions";
import { draftAnswer, markReplied, markSaidNo, markThreadSentByHand, sendAnswer, sendFollowUp, setFollowUpsStopped } from "./thread-actions";
import { OpenInMail } from "@/components/open-in-mail";

// What comes after the first email (7 Dec), above the sent email:
// - no reply after 4 days: a short follow-up to approve (at most 2);
// - they replied: paste their reply and Pip writes your answer to approve.
// Nothing goes out without Approve, and Approve waits 5 s with Undo.
type Thread = NonNullable<PitchDetail["thread"]>;
const dateText = (t: number) => new Date(t).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const LABEL = { positive: "Sounds interested", neutral: "A question or a maybe", negative: "Sounds like a no" } as const;

// to: their address when the student sends from their own mail (no Gmail
// connected, 8 Dec). Then the emails open in Gmail or the mail app instead.
export function AfterSend({ id, status, thread, hasEmail, to }: { id: string; status: string; thread: Thread | undefined; hasEmail: boolean; to?: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const f = thread?.followUp;

  const toggleStop = (stopped: boolean) =>
    start(async () => {
      const r = await setFollowUpsStopped(id, stopped);
      setResult(r);
      router.refresh();
    });

  if (status === "replied" || f?.state === "replied") return <ReplyHelper id={id} answers={thread?.answers ?? 0} to={to} />;
  // Pipline can't see their inbox, so the student says when a reply came.
  const replied = to ? (
    <button type="button" disabled={pending} onClick={() => start(async () => { setResult(await markReplied(id)); router.refresh(); })} className="ml-1.5 font-semibold underline underline-offset-4">
      They replied
    </button>
  ) : null;
  if (!f || f.state === "none") return null;

  let body: React.ReactNode = null;
  if (f.state === "waiting") {
    body = (
      <Note icon={Clock}>
        If they don&apos;t reply, follow-up {f.kind === "followup_1" ? 1 : 2} of 2 will be ready on <b>{dateText(f.dueAt)}</b>. You approve it first.
        <button type="button" disabled={pending} onClick={() => toggleStop(true)} className="ml-1.5 font-semibold underline underline-offset-4">
          Don&apos;t follow up
        </button>
        {replied}
      </Note>
    );
  } else if (f.state === "done") {
    body =
      f.reason === "stopped" ? (
        <Note icon={BellOff}>
          No follow-ups for this business.
          <button type="button" disabled={pending} onClick={() => toggleStop(false)} className="ml-1.5 font-semibold underline underline-offset-4">
            Turn back on
          </button>
        </Note>
      ) : f.reason === "max" ? (
        <Note icon={Check}>2 follow-ups sent. Nothing more goes out unless they reply.</Note>
      ) : null;
  } else if (f.state === "due" && thread?.draft) {
    body = <FollowUpEditor id={id} kind={f.kind} days={f.days} initial={thread.draft} hasEmail={hasEmail} to={to} onStop={() => toggleStop(true)} replied={replied} />;
  }
  if (!body) return null;
  return (
    <div className="mb-4 flex flex-col gap-2">
      {body}
      {result && <p className={cn("pp-rise rounded-xl px-4 py-2.5 text-sm", result.ok ? "bg-ok-soft text-ok-ink" : "bg-destructive/10 text-destructive")}>{result.message}</p>}
    </div>
  );
}

function Note({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span>{children}</span>
    </p>
  );
}

// The 5-second wait with Undo, the same as the first email.
function useHold(key: string) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null) return;
    const t = setInterval(() => {
      const h = holds.get(key);
      setLeft(h ? Math.max(1, Math.ceil((h.until - Date.now()) / 1000)) : null);
    }, 250);
    return () => clearInterval(t);
  }, [left, key]);
  useEffect(() => {
    const h = holds.get(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (h) setLeft(Math.max(1, Math.ceil((h.until - Date.now()) / 1000)));
  }, [key]);
  return { left, begin: () => setLeft(5), undo: () => (holds.get(key)?.cancel(), setLeft(null)), clear: () => setLeft(null) };
}

// A small email box: subject, message, the checks, and Approve.
function ShortEmail({
  title,
  badge,
  mail,
  setMail,
  holdKey,
  label,
  disabled,
  send,
  extra,
  byHand,
}: {
  title: React.ReactNode;
  badge?: React.ReactNode;
  mail: { subject: string; body: string };
  setMail: (m: { subject: string; body: string }) => void;
  holdKey: string;
  label: string;
  disabled?: boolean;
  send: () => Promise<ActionResult>;
  extra?: React.ReactNode;
  byHand?: { to: string; mark: () => Promise<ActionResult> };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const h = useHold(holdKey);
  const checks = checkEmail(mail.body, SHORT_LIMITS);
  const ok = checks.every((c) => c.ok);
  const [opened, setOpened] = useState(false);
  const markSent = () =>
    start(async () => {
      const r = await runJob(holdKey, { label: "Saving…", href: location.pathname }, byHand!.mark);
      if (!r) return;
      setResult(r);
      if (r.ok) {
        setOpened(false);
        router.refresh();
      }
    });
  const approve = () => {
    navigator.vibrate?.(12);
    setResult(null);
    h.begin();
    start(async () => {
      const r = await runJob(holdKey, { label: "Sending your email…", href: location.pathname }, async (): Promise<ActionResult> =>
        (await hold(holdKey, "send")) ? send() : { ok: true, undone: true, message: "Not sent." },
      );
      h.clear();
      if (!r) return;
      setResult(r);
      if (r.ok && !r.undone) router.refresh();
    });
  };
  return (
    <section className="overflow-hidden rounded-card border border-primary/40 bg-card shadow-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h3 className="flex items-center gap-2 text-[15px] font-bold">{title}</h3>
        {badge}
      </div>
      <label className="flex items-center gap-3 border-b border-border px-4 py-1 text-sm">
        <span className="w-14 shrink-0 text-muted-foreground">Subject</span>
        <input value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} disabled={pending} className="h-9 min-w-0 flex-1 bg-transparent font-semibold outline-none" />
      </label>
      <textarea
        aria-label="Message"
        value={mail.body}
        onChange={(e) => setMail({ ...mail, body: e.target.value })}
        disabled={pending}
        className="block min-h-48 w-full resize-y bg-transparent px-4 py-4 text-[14.5px] leading-relaxed outline-none max-lg:[field-sizing:content]"
      />
      <div className="flex flex-col gap-3 border-t border-border bg-muted/40 px-4 py-4">
        <ul className="flex flex-wrap gap-1.5 text-[13px]">
          {checks.map((c) => (
            <li key={c.label} className={cn("flex items-center gap-1 rounded-full border px-2.5 py-1", c.ok ? "border-border bg-card" : "border-destructive/40 bg-destructive-soft text-destructive")}>
              {c.ok ? <Check className="size-3.5 text-ok-ink" strokeWidth={3} /> : <X className="size-3.5" />}
              {c.label}
              {c.detail && <span className="text-muted-foreground">· {c.detail}</span>}
            </li>
          ))}
        </ul>
        {result && <p className={cn("pp-rise rounded-xl px-4 py-2.5 text-sm", result.ok ? "bg-ok-soft text-ok-ink" : "bg-destructive/10 text-destructive")}>{result.message}</p>}
        {byHand ? (
          <>
            {opened && (
              <div role="status" className="pp-rise flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">Sent it? Mark it here.</span>
                <Button size="sm" disabled={pending} onClick={markSent}>
                  <Check /> {pending ? "Saving…" : "Yes, I sent it"}
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOpened(false)}>
                  Not yet
                </Button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <OpenInMail mail={{ to: byHand.to, subject: mail.subject, body: mail.body }} disabled={!ok || pending || disabled} onOpen={() => setOpened(true)} />
              {extra}
            </div>
          </>
        ) : h.left !== null ? (
          <div role="status" className="pp-rise flex items-center gap-3 rounded-full bg-primary py-1.5 pr-1.5 pl-4 text-sm font-semibold text-primary-foreground">
            <span className="flex-1">Sending in {h.left} s</span>
            <button type="button" onClick={h.undo} className="press flex h-9 items-center gap-1.5 rounded-full bg-primary-foreground px-4 text-primary">
              <Undo2 className="size-4" /> Undo
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="lg" disabled={!ok || pending || disabled} onClick={approve}>
              <Send /> {label}
            </Button>
            {extra}
          </div>
        )}
      </div>
    </section>
  );
}

function FollowUpEditor({ id, kind, days, initial, hasEmail, to, onStop, replied }: { id: string; kind: "followup_1" | "followup_2"; days: number; initial: { subject: string; body: string }; hasEmail: boolean; to?: string | null; onStop: () => void; replied?: React.ReactNode }) {
  const [mail, setMail] = useState(initial);
  return (
    <ShortEmail
      title={<><MessageSquareReply className="size-4 text-muted-foreground" /> Follow-up {kind === "followup_1" ? "1" : "2"} of 2</>}
      badge={<span className="text-xs text-muted-foreground">No reply in {days} days</span>}
      mail={mail}
      setMail={setMail}
      holdKey={`followup:${id}`}
      label="Approve and send"
      disabled={!hasEmail}
      send={() => sendFollowUp(id, mail)}
      byHand={to ? { to, mark: () => markThreadSentByHand(id, "followup", mail) } : undefined}
      extra={
        <>
          <Button variant="ghost" size="lg" onClick={onStop}>
            <BellOff /> Don&apos;t follow up
          </Button>
          {replied}
        </>
      }
    />
  );
}

// They replied: paste it, Pip writes the answer, you approve.
function ReplyHelper({ id, answers, to }: { id: string; answers: number; to?: string | null }) {
  const router = useRouter();
  const [theirs, setTheirs] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<null | { label: keyof typeof LABEL; mail: { subject: string; body: string } }>(null);
  const [closed, setClosed] = useState<string | null>(null);

  const write = () =>
    start(async () => {
      setError(null);
      const r = await draftAnswer(id, theirs);
      if (!r.ok) return setError(r.message);
      setDraft({ label: r.label, mail: { subject: r.subject, body: r.body } });
    });

  if (draft) {
    return (
      <div className="mb-4 flex flex-col gap-2">
        <ShortEmail
          title={<><Sparkles className="size-4 text-muted-foreground" /> Your answer</>}
          badge={<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", draft.label === "negative" ? "bg-destructive/10 text-destructive" : draft.label === "positive" ? "bg-ok-soft text-ok-ink" : "bg-muted text-muted-foreground")}>{LABEL[draft.label]}</span>}
          mail={draft.mail}
          setMail={(mail) => setDraft({ ...draft, mail })}
          holdKey={`answer:${id}`}
          label="Approve and send"
          send={() => sendAnswer(id, draft.mail)}
          byHand={to ? { to, mark: () => markThreadSentByHand(id, "answer", draft.mail) } : undefined}
          extra={
            <>
              <Button variant="ghost" size="lg" onClick={() => setDraft(null)}>
                <RotateCcw /> Start over
              </Button>
              {draft.label === "negative" && (
                <Button
                  variant="outline"
                  size="lg"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await markSaidNo(id);
                      setClosed(r.message);
                      router.refresh();
                    })
                  }
                >
                  Mark as a no
                </Button>
              )}
            </>
          }
        />
        {closed && <p className="rounded-xl bg-muted px-4 py-2.5 text-sm">{closed}</p>}
      </div>
    );
  }

  return (
    <section className="mb-4 overflow-hidden rounded-card border border-primary/40 bg-card shadow-card">
      <div className="border-b border-border px-4 py-3">
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <MessageSquareReply className="size-4 text-ok-ink" /> They replied
        </h3>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Read it in Gmail, then paste it here. Pip writes your answer and you approve it.
          {answers > 0 && ` You've answered ${answers === 1 ? "once" : `${answers} times`} from here.`}
        </p>
      </div>
      <textarea
        aria-label="Their reply"
        value={theirs}
        onChange={(e) => setTheirs(e.target.value)}
        placeholder="Paste their reply here"
        disabled={pending}
        className="block min-h-32 w-full resize-y bg-transparent px-4 py-3 text-[14.5px] leading-relaxed outline-none max-lg:[field-sizing:content]"
      />
      <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/40 px-4 py-3">
        <Button disabled={pending || theirs.trim().length < 2} onClick={write}>
          <Sparkles /> {pending ? "Writing…" : "Write my answer"}
        </Button>
        {error && <span className="text-sm text-destructive">{error}</span>}
      </div>
    </section>
  );
}
