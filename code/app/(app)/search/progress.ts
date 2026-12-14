// How far along a Find businesses run is, and about how long is left
// (8 Dec: "there should be a loading bar properly, because otherwise it's
// hard to estimate"). Pure maths on the run's state, no server calls, so it
// costs nothing and can be tested on its own.
//
// A run has three stages:
// 1. Find: search Google Maps or the web and pick businesses (about a minute).
// 2. Check: open and measure each business's site, two at a time (about a
//    minute each). Once one business is done, the estimate uses how long
//    checks really took on this run instead of the guess.
// 3. Done: drafts are ready for you to approve.
//
// The bar never goes backwards and never claims 100% until the run ends.

import type { RunState } from "./run-store";

export type Stage = "find" | "check" | "done";
export type Progress = { stage: Stage; percent: number; secondsLeft: number | null; checked: number; total: number };

const FIND_GUESS = 60; // seconds to find businesses, before we know better
const CHECK_GUESS = 70; // seconds to check one business
const FIND_SHARE = 0.2; // finding is about a fifth of a typical run

// The server's live steps say roughly where finding has got to.
const FIND_MARKS: [RegExp, number][] = [
  [/^Looking at businesses you already have/i, 0.1],
  [/^Reading (Startup India|Y Combinator)/i, 0.2],
  [/^Searching (Google Maps|the web)/i, 0.25],
  [/^Opening .* page/i, 0.5],
  [/^Checking \d+ saved/i, 0.5],
  [/^Keeping only real local businesses/i, 0.55],
  [/^Checking \d+ websites on Google Maps/i, 0.75],
  [/^Picking your businesses/i, 0.92],
];

export function findFraction(steps: string[], elapsed: number): number {
  let mark = 0;
  for (const s of steps) for (const [re, at] of FIND_MARKS) if (re.test(s)) mark = Math.max(mark, at);
  // Time keeps the bar moving between steps, but slows down near the end.
  const byTime = 0.95 * (1 - Math.exp(-elapsed / FIND_GUESS));
  return Math.min(0.97, Math.max(mark, byTime));
}

export function runProgress(state: Pick<RunState, "running" | "leads" | "finding" | "form" | "findSecs">, now: number, atOnce: number): Progress {
  const leads = state.leads ?? [];
  if (!state.running) return { stage: "done", percent: 100, secondsLeft: 0, checked: leads.length, total: leads.length };

  // Stage 1: still finding.
  if (!state.leads) {
    const elapsed = state.finding ? (now - state.finding.startedAt) / 1000 : 0;
    const f = findFraction(state.finding?.steps ?? [], elapsed);
    const want = state.form.count;
    const findLeft = Math.max(5, FIND_GUESS * (1 - f));
    return { stage: "find", percent: Math.round(100 * FIND_SHARE * f), secondsLeft: Math.round(findLeft + Math.ceil(want / atOnce) * CHECK_GUESS), checked: 0, total: want };
  }

  // Stage 2: checking each business.
  const total = leads.length;
  const finished = leads.filter((l) => l.status === "done" || l.status === "error");
  const timed = finished.filter((l) => l.startedAt && l.endedAt).map((l) => (l.endedAt! - l.startedAt!) / 1000);
  const perCheck = timed.length ? Math.max(15, timed.reduce((a, b) => a + b, 0) / timed.length) : CHECK_GUESS;
  let work = 0; // business-checks done, counting part-done ones
  let leftSecs = 0; // seconds of checking still to do, if done one at a time
  for (const l of leads) {
    if (l.status === "done" || l.status === "error") work += 1;
    else if (l.status === "running" && l.startedAt) {
      const el = (now - l.startedAt) / 1000;
      const part = 0.95 * (1 - Math.exp(-el / perCheck));
      work += part;
      leftSecs += Math.max(5, perCheck - el);
    } else leftSecs += perCheck;
  }
  const checkShare = total ? work / total : 1;
  const percent = Math.min(99, Math.round(100 * (FIND_SHARE + (1 - FIND_SHARE) * checkShare)));
  const busy = Math.max(1, Math.min(atOnce, total - finished.length));
  return { stage: total && finished.length < total ? "check" : "done", percent, secondsLeft: total ? Math.round(leftSecs / busy) : 0, checked: finished.length, total };
}

// The highest percent shown so far for this run, so the bar never slides
// back when the estimate is corrected (a check took longer than expected).
const best = { run: 0, at: 0 };
export function steady(run: number, percent: number): number {
  if (best.run !== run) Object.assign(best, { run, at: 0 });
  best.at = Math.max(best.at, percent);
  return best.at;
}

// "About 3 min left", "Under a minute left", "Almost done".
export function timeLeftText(secs: number | null): string {
  if (secs === null) return "";
  if (secs <= 10) return "Almost done";
  if (secs < 60) return "Under a minute left";
  const m = Math.round(secs / 60);
  return `About ${m} min left`;
}
