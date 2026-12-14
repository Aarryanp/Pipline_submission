// "Needs you": one list of everything waiting on the student, most urgent
// first. Pitch drafts and follow-ups to approve and saved opportunities that close within a
// week. Home shows the list; the menu shows the count as a badge.
// Plain rules only, so tests can use it.
import type { LeadCard, TrackedItem } from "./types";

// Same rule as daysLeft in opportunity-format (kept here so tests can import
// this file on its own).
const daysTo = (deadline: string | null, now: number) => {
  const t = deadline ? Date.parse(deadline) : NaN;
  return Number.isNaN(t) ? null : Math.ceil((t - now) / 86_400_000);
};
const whenText = (d: number) => (d === 0 ? "Closes today" : d === 1 ? "Closes tomorrow" : `${d} days left`);

export type NeedsYouItem = {
  key: string;
  kind: "pitch" | "deadline";
  title: string;
  reason: string;
  href: string;
  action: "Review" | "Apply";
  logo: string | null;
  org: string;
  group: "Today" | "This week";
  days: number; // 0 = today; drafts count as today
};

export function needsYou(leads: LeadCard[], items: TrackedItem[], now = Date.now()): NeedsYouItem[] {
  const pitches: NeedsYouItem[] = leads
    .filter((l) => (l.stage === "needs_approval" || l.followUpDue) && l.pitchId)
    .map((l) => ({
      key: `pitch:${l.key}`,
      kind: "pitch",
      title: l.companyName,
      reason: l.followUpDue ? "Follow-up ready · no reply yet" : l.topProblem ? `Draft pitch ready · ${l.topProblem}` : "Draft pitch ready to approve",
      href: `/pitch/${l.pitchId}`,
      action: "Review",
      logo: null,
      org: l.companyName,
      group: "Today",
      days: 0,
    }));

  const deadlines: NeedsYouItem[] = items
    .filter((t) => t.status === "saved")
    .map((t) => ({ t, d: daysTo(t.data.deadline, now) }))
    .filter((x): x is { t: TrackedItem; d: number } => x.d !== null && x.d >= 0 && x.d <= 7)
    .map(({ t, d }) => ({
      key: `deadline:${t.id}`,
      kind: "deadline",
      title: t.data.title,
      reason: `${t.data.org} · ${whenText(d)}`,
      href: `/opportunities?o=${t.ref.startsWith("unstop:") ? t.ref.slice(7) : t.ref}`,
      action: "Apply",
      logo: t.data.logo ?? null,
      org: t.data.org,
      group: d <= 1 ? "Today" : "This week",
      days: d,
    }));

  // Drafts first inside "Today" (they need only a tap), then by days left.
  return [...pitches, ...deadlines].sort((a, b) => a.days - b.days || (a.kind === "pitch" ? -1 : 1));
}
