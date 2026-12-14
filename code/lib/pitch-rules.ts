// Email rules (the "Pitch rules" row in ARCHITECTURE.md).
// The Pitch review screen runs these on every edit, and the email step will
// run them before saving a draft.

export const BANNED_PHRASES = [
  "i hope this email finds you well",
  "esteemed organization",
  "elevate",
  "leverage",
  "seamless",
  "i came across your company",
  // 6 Dec: stiff, template-sounding openers ("very formal… and weird").
  "dear sir",
  "dear madam",
  "do the needful",
  "i am writing to inform",
];

// 6 Dec: Aarryan found the drafts "very formal, short and weird" and asked
// how the industry writes them. Tested cold-email advice (Lavender's
// research, Josh Braun, "Predictable Revenue") says about 75 to 125 words,
// about them, one proven problem and an easy question. So 75 to 150 words:
// room for a proper hello and one real detail, still quick to read.
// (27 Nov it went from 100 to 130 for a proper introduction.)
export const MIN_WORDS = 75;
export const MAX_WORDS = 150;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function countLinks(text: string): number {
  return (text.match(/https?:\/\/\S+|\[link\]/gi) ?? []).length;
}

export type RuleCheck = { label: string; ok: boolean; detail?: string };

// Follow-ups and answers to a reply are shorter than a first email (7 Dec).
export const SHORT_LIMITS = { min: 25, max: 110 };

export function checkEmail(body: string, limits: { min: number; max: number } = { min: MIN_WORDS, max: MAX_WORDS }): RuleCheck[] {
  const lower = body.toLowerCase();
  const words = countWords(body);
  const found = BANNED_PHRASES.filter((p) => lower.includes(p));
  const links = countLinks(body);
  const hasOptOut = /\bno\b|not interested|won't write again|unsubscribe/i.test(body);

  return [
    {
      label: `${limits.min}–${limits.max} words`,
      ok: words >= limits.min && words <= limits.max,
      detail: `${words} words`,
    },
    {
      label: "No banned phrases",
      ok: found.length === 0,
      detail: found.length ? `Found: “${found.join("”, “")}”` : undefined,
    },
    // At most one link. A slow-site email has none: the facts are in the email
    // itself. A dead-site email links to the new website that was made.
    { label: "At most one link", ok: links <= 1, detail: `${links} found` },
    { label: "Easy way to say no", ok: hasOptOut },
    {
      label: "Plain text (no bullets, bold or emojis)",
      ok: !/(^|\n)\s*[-*•]\s|\*\*|[\u{1F300}-\u{1FAFF}]/u.test(body),
    },
  ];
}

export function emailPasses(body: string, limits?: { min: number; max: number }): boolean {
  return checkEmail(body, limits).every((c) => c.ok);
}

// Nothing is sent unless the student pressed Approve (status "approved" with
// a time), and the email still passes every rule. The Gmail step (step 9)
// must call this right before sending.
export function canSend(pitch: { status: string; approved_at: string | null; email_body: string | null }): boolean {
  return pitch.status === "approved" && Boolean(pitch.approved_at) && emailPasses(pitch.email_body ?? "");
}
