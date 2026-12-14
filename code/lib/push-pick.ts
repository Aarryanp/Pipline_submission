// Which of Pip's tips become phone alerts (7 Dec). Plain rules only, so tests
// can use it. Only the four kinds that are worth a buzz: drafts waiting,
// something closing soon, a joined event's date, and a new strong match.
// Skill tips stay inside the app. At most 2 alerts a day, and never the same
// one twice.
import type { Tip } from "./pip-tips";

const ORDER: Tip["kind"][] = ["draft", "closing", "event", "new"];
export const MAX_PER_DAY = 2;

export function pushPicks(tips: Tip[], alreadySent: Set<string>, max = MAX_PER_DAY): Tip[] {
  return tips
    .filter((t) => ORDER.includes(t.kind) && !alreadySent.has(t.id))
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    .slice(0, max);
}

// The alert's words: Pip's tip title and text, cut to what a lock screen shows.
export function pushText(t: Tip): { title: string; body: string; url: string; tag: string } {
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  return { title: cut(t.title, 70), body: cut(t.text, 160), url: t.href, tag: t.kind };
}
