// Follow-ups (7 Dec). After a pitch is sent, if nobody replies in 4 days, a
// short follow-up draft waits in "Needs you". The student reads it and
// presses Approve, like the first email. At most 2 follow-ups, and none after
// any reply, after a "no", or after the student says stop.
// Plain rules only, so tests can use them.

export const FOLLOW_UP_DAYS = 4;
export const MAX_FOLLOW_UPS = 2;
const DAY = 86_400_000;

export type ThreadMessage = { kind: string; at: string };
export type FollowUpKind = "followup_1" | "followup_2";
export type FollowUpState =
  | { state: "none" } // not sent yet, or nothing more to send
  | { state: "waiting"; kind: FollowUpKind; dueAt: number }
  | { state: "due"; kind: FollowUpKind; days: number }
  | { state: "replied" }
  | { state: "done"; reason: "max" | "stopped" | "declined" };

export function followUpState(status: string, messages: ThreadMessage[], stopped: boolean, now = Date.now()): FollowUpState {
  if (messages.some((m) => m.kind === "reply") || status === "replied") return { state: "replied" };
  if (status === "declined") return { state: "done", reason: "declined" };
  if (!["sent", "opened"].includes(status)) return { state: "none" };
  const ours = messages.filter((m) => m.kind === "first" || m.kind.startsWith("followup_"));
  if (!ours.some((m) => m.kind === "first")) return { state: "none" };
  if (stopped) return { state: "done", reason: "stopped" };
  const sentFollowUps = ours.filter((m) => m.kind.startsWith("followup_")).length;
  if (sentFollowUps >= MAX_FOLLOW_UPS) return { state: "done", reason: "max" };
  const last = Math.max(...ours.map((m) => Date.parse(m.at)).filter(Number.isFinite));
  const kind: FollowUpKind = sentFollowUps === 0 ? "followup_1" : "followup_2";
  const dueAt = last + FOLLOW_UP_DAYS * DAY;
  if (now < dueAt) return { state: "waiting", kind, dueAt };
  return { state: "due", kind, days: Math.floor((now - last) / DAY) };
}

// One short line about the main problem, in a shop owner's words.
export function problemLine(problem: string, evidence: string): string {
  const score = Number(evidence.match(/speed score (\d+)\/100/)?.[1]);
  if (Number.isFinite(score) && score > 0) return `Google's phone speed test scored it ${score} out of 100, so some visitors give up before it opens.`;
  if (/slow/i.test(problem)) return "It opens slowly on phones, so some visitors give up before it loads.";
  return `The main thing I noticed: ${problem.charAt(0).toLowerCase()}${problem.slice(1).replace(/\.$/, "")}.`;
}

// "Hi Riya," / "Hi Dr. Joshi," / "Hi there,".
export function greeting(name: string | null | undefined): string {
  const n = name?.trim() ?? "";
  return !n ? "Hi there," : /^dr\.?\s/i.test(n) ? `Hi ${n.replace(/^dr\.?\s+/i, "Dr. ")},` : `Hi ${n.split(/\s+/)[0]},`;
}

// The follow-up the student starts from. Written from a template (no AI, so
// it's instant and free); they can change any word before approving.
export function followUpDraft(o: {
  kind: FollowUpKind;
  firstSubject: string;
  contactName: string | null;
  companyName: string;
  studentName: string | null;
  problem: string;
  evidence: string;
  forWork?: boolean; // a startup asked for work (7 Dec), not a website pitch
}): { subject: string; body: string } {
  const hi = greeting(o.contactName);
  const me = o.studentName?.trim() || "";
  const sign = me ? `Thanks,\n${me}` : "Thanks";
  const subject = /^re:/i.test(o.firstSubject) ? o.firstSubject : `Re: ${o.firstSubject || `${o.companyName}'s website`}`;
  if (o.forWork) {
    const subjectW = /^re:/i.test(o.firstSubject) ? o.firstSubject : `Re: ${o.firstSubject || `Helping ${o.companyName}`}`;
    const bodyW =
      o.kind === "followup_1"
        ? `${hi}\n\nI wrote to you a few days ago asking if I could help ${o.companyName}. I know there's no open post, so I'm happy to start with a small task to show you how I work.\n\nWould that be useful?\n\nIf it's not a fit, just reply "no" and I won't write again.\n\n${sign}`
        : `${hi}\n\nOne last note from me, and then I'll leave you be. If you ever need an extra pair of hands at ${o.companyName}, I'd be glad to help.\n\nIf now isn't a good time, that's fine. Just reply "no" and I won't write again.\n\n${sign}`;
    return { subject: subjectW, body: bodyW };
  }
  const body =
    o.kind === "followup_1"
      ? `${hi}

I wrote to you a few days ago about your website. ${problemLine(o.problem, o.evidence)}

I can fix it this week without changing how it looks. Want me to send you the short list of changes I'd make?

If it's not for you, just reply "no" and I won't write again.

${sign}`
      : `${hi}

One last note from me about ${o.companyName}'s website, and then I'll leave you be. My offer to fix it still stands, and the list of changes takes me a day to send.

If now isn't a good time, that's fine. Just reply "no" and I won't write again.

${sign}`;
  return { subject, body };
}
