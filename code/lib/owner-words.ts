import type { Finding } from "./types";

// The company page is read by a clinic or shop owner, not a developer, so
// each finding is put in their words there (7 Dec). Only the wording
// changes: every number is still the one the tool measured.
export function forOwner(f: Finding): { problem: string; evidence: string; source: string } {
  return { problem: f.problem, evidence: speedLine(f.evidence) ?? f.evidence, source: sourceLine(f.source) };
}

function speedLine(e: string): string | null {
  const score = e.match(/(?:speed|performance) score (\d+)\/100/i)?.[1];
  if (!score) return null;
  const secs = e.match(/(?:takes|about) (?:about )?([\d.]+) ?s(?:econds)?\b/i)?.[1];
  const mb = e.match(/downloads ([\d.]+) MB/i)?.[1];
  const parts = [
    secs ? `Your site takes about ${secs} seconds to open on a phone.` : "Your site is slow to open on a phone.",
    `Google scores its phone speed ${score} out of 100.`,
    mb ? `Each visit downloads ${mb} MB, which is heavy on mobile data.` : "",
  ];
  return parts.filter(Boolean).join(" ");
}

function sourceLine(s: string): string {
  if (/pagespeed/i.test(s)) return "Checked with Google PageSpeed Insights";
  if (/website read|olostep/i.test(s)) return "Checked on your home page";
  if (/website check/i.test(s)) return "Checked by opening your site";
  if (/screenshot/i.test(s)) return "From a look at your home page";
  return s;
}
