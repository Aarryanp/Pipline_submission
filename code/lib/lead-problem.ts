import type { Finding } from "@/lib/types";

// The main problem of a pitch (8 Dec, Aarryan: "the problem and the email
// don't match"). Clients shows the first measured finding as the headline,
// so the email must lead with that same one. Plain rules, no AI, so the
// screen and the tests can use them too.

export const leadFinding = (findings: Finding[]): Finding | null => findings.find((f) => f.hard) ?? null;

// The numbers in a finding ("5 of the 25 links" -> 5, 25; "44/100" -> 44).
const numbers = (text: string) => [...new Set((text.match(/\d+(?:\.\d+)?/g) ?? []).filter((n) => !/^(100)$/.test(n)))];

// Words that show the email talks about this problem, when it has no number.
const WORDS: [RegExp, RegExp][] = [
  [/broken link|error page/i, /link|error|dead end|doesn'?t open|broken/i],
  [/slow|speed|heavy/i, /speed|slow|seconds|fast/i],
  [/secure|https|certificate/i, /secure|padlock|warning|https/i],
  [/out of date|©|copyright/i, /20\d\d|out of date|old/i],
  [/title/i, /title/i],
  [/contact|whatsapp|booking|enquir/i, /whatsapp|call|book|contact|enquir/i],
  [/phone screen|breaks on phones|layout/i, /phone|screen|mobile/i],
  [/google|seo|search/i, /google|search/i],
];

// Does the email mention the main problem? Every number from it must appear
// (rounded seconds count), or, for a problem with no number, a word about it.
export function mentionsLead(body: string, lead: Finding | null): boolean {
  if (!lead) return true;
  const nums = numbers(lead.evidence);
  if (nums.length) {
    const firstTwo = nums.slice(0, 2);
    return firstTwo.every((n) => new RegExp(`(^|[^\\d.])(${n.replace(".", "\\.")}|${Math.round(Number(n))})([^\\d]|$)`).test(body));
  }
  const pair = WORDS.find(([about]) => about.test(`${lead.problem} ${lead.evidence}`));
  return pair ? pair[1].test(body) : true;
}
