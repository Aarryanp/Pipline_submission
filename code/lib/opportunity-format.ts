// Small helpers to show an opportunity in words. Used by the screens.
import type { Opportunity } from "./unstop";
import type { TrackStatus } from "./types";

export const KIND_LABEL: Record<Opportunity["kind"], string> = {
  internships: "Internship",
  jobs: "Job",
  hackathons: "Hackathon",
  competitions: "Competition",
};

// 0–100 "how well it fits", from the match score (about 0–100 points).
// Used only when a listing names too few skills to count (see matchPercent).
export function fitPercent(score: number): number {
  return Math.max(20, Math.min(99, Math.round(40 + score * 0.7)));
}

// The number shown on a listing (7 Dec, honest): the share of the skills it
// asks for that you have. When it names fewer than 2 skills, the old
// score-based guess, capped at 50 (8 Dec, was 75): with no skill list to count, a guess
// should never sit above listings with real evidence, like Devfolio did.
export const GUESS_CAP = 50;
export function matchPercent(m: { score: number; fit?: { percent: number | null } }): number {
  if (m.fit && m.fit.percent !== null) return m.fit.percent;
  return Math.min(GUESS_CAP, fitPercent(m.score));
}

// What the number means, in words, for the same listing.
export function matchWords(m: { score: number; fit?: { percent: number | null; have: string[]; asked: string[] } }): string {
  if (m.fit && m.fit.percent !== null) return `You have ${m.fit.have.length} of the ${m.fit.asked.length} skills it asks for`;
  return "It doesn't list its skills, so this is a guess from the title and description";
}

export function daysLeft(deadline: string | null, now = Date.now()): number | null {
  if (!deadline) return null;
  const t = Date.parse(deadline);
  return Number.isNaN(t) ? null : Math.ceil((t - now) / 86_400_000);
}

export function deadlineText(deadline: string | null, now = Date.now()): string | null {
  const d = daysLeft(deadline, now);
  if (d === null) return null;
  if (d < 0) return "Closed";
  if (d === 0) return "Closes today";
  if (d === 1) return "Closes tomorrow";
  if (d <= 14) return `${d} days left`;
  // A date in another year says the year, so "1 Dec" next year isn't read as last week.
  const at = new Date(deadline!);
  const otherYear = at.getFullYear() !== new Date(now).getFullYear();
  return `Closes ${at.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(otherYear ? { year: "numeric" } : {}) })}`;
}

export function placeText(o: Opportunity): string | null {
  if (o.mode === "online") return "Online";
  if (o.places.length) return o.places.slice(0, 2).join(", ");
  return o.mode === "in person" ? "In person" : null;
}

// My applications: three plain stages (5 Dec: Aarryan found Interview and
// Offer confusing). Older cards marked "interview" show under Applied, and
// "offer" is shown as Selected. Closed ones sit in a fold at the bottom.
export const TRACK_COLUMNS: { status: TrackStatus; title: string; hint: string; dot: string }[] = [
  { status: "saved", title: "Saved", hint: "You like it and haven't applied yet", dot: "bg-primary" },
  { status: "applied", title: "Applied", hint: "You applied and are waiting to hear back", dot: "bg-status-waiting" },
  { status: "offer", title: "Selected", hint: "You got in", dot: "bg-ok" },
  { status: "closed", title: "Closed", hint: "Not going ahead", dot: "bg-status-skipped" },
];

// Which column a card shows in ("interview" is an old stage).
export function trackColumn(status: TrackStatus): TrackStatus {
  return status === "interview" ? "applied" : status;
}
