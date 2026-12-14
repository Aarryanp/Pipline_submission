import { askJson } from "@/lib/gemini";
import { BANNED_PHRASES, checkEmail, MAX_WORDS, MIN_WORDS } from "@/lib/pitch-rules";
import type { Finding, Student } from "@/lib/types";
import { greeting } from "@/lib/follow-ups";
import { leadFinding, mentionsLead } from "@/lib/lead-problem";

// Step 8: write the first email, in the tone the student picks (friendly by
// default; they can ask for another tone or write their own), following the
// pitch rules (docs/06-blueprint.md section 6). The code checks every draft
// with the same rules as the Pitch review screen and asks Gemini to rewrite
// it (up to 3 tries) if any rule fails.

export const TONES = {
  friendly: "Warm, natural and polite, like a helpful local student writing to a business owner they respect. Everyday words, a little personality, no slang and no hype.",
  formal: "Polite and professional. Full sentences, no slang, no exclamation marks, but still human, never stiff.",
  short: "As short as the rules allow (about 80 words). Every sentence does one job, still warm.",
} as const;
export type Tone = keyof typeof TONES;
export const isTone = (t: unknown): t is Tone => typeof t === "string" && t in TONES;

export type Draft = { subject: string; body: string; passes: boolean; problems: string[] };

const schema = {
  type: "object",
  properties: { subject: { type: "string" }, body: { type: "string" } },
  required: ["subject", "body"],
};

// Why the student is writing, from the goal they picked. Fixed text, so the
// model can't invent a reason.
const WHY: Record<string, string> = {
  freelance: "I'm starting out doing small website projects for local businesses",
  internship: "I'm building real experience by helping local businesses with their websites",
  job: "I'm building real experience by helping local businesses with their websites",
};

// What a fact means for the owner, in plain words. For speed we quote
// Google's own phone test by name ("scores your site 28 out of 100"), so the
// number is clearly Google's, not the student's opinion. The seconds come
// from the same test; the 3-second line is Google's published research.
export function plainFact(f: Finding): string {
  const score = Number(f.evidence.match(/speed score (\d+)\/100/)?.[1]);
  // 8 Dec (Aarryan: "it can be because of internet connection also"): say
  // plainly it's Google's standard test, which loads the page the same way
  // for every site (a mid-range phone on a slower mobile connection), so it's
  // not about anyone's own internet.
  const google = Number.isFinite(score) && score > 0 ? `Google's standard phone speed test (PageSpeed Insights, which loads every site the same way, like a typical phone on mobile data) scores the site ${score} out of 100` : "";
  if (f.problem === "Slow on phones") {
    const s = Number(f.evidence.match(/about ([\d.]+) seconds/)?.[1]);
    const lead = google || "Google's standard phone speed test (PageSpeed Insights) marks the site as slow";
    return `${lead}${s ? `, and in that test the main content takes about ${Math.round(s)} seconds to show` : ""}. Google's research says many people on phones leave a page that takes longer than 3 seconds, so some visitors may give up before they see the phone number or services.`;
  }
  if (f.problem === "Heavy pages" && google) return `${google}, mostly because of large images, so pages are slow to open on phones.`;
  if (f.problem === "Broken links") return `${f.evidence.replace(/^./, (c) => c.toUpperCase())}, so visitors who tap them hit a dead end instead of what they were looking for.`;
  return `${f.problem}: ${f.evidence}`;
}

// What the student offers to do about the main problem, so the email's offer
// matches what it pointed out (8 Dec).
function fixFor(lead: Finding | null): string {
  const p = `${lead?.problem ?? ""} ${lead?.evidence ?? ""}`;
  if (/slow|speed|heavy/i.test(p)) return "make it fast on phones without changing how it looks";
  if (/broken link|error page/i.test(p)) return "fix those broken links (and check the rest of the site for more)";
  if (/secure|https|certificate/i.test(p)) return "set up the secure padlock so browsers stop warning visitors";
  if (/out of date|©|copyright/i.test(p)) return "freshen up the out-of-date parts without changing the look";
  if (/contact|whatsapp|booking|enquir/i.test(p)) return "add a simple call, WhatsApp or booking button";
  if (/phone screen|breaks on phones|layout/i.test(p)) return "make it work properly on phone screens without changing how it looks";
  if (/title|description|google|seo|search/i.test(p)) return "fix this so the site shows up properly on Google";
  return "fix this on their current website without changing how it looks";
}

export async function draftEmail(opts: {
  student: Student;
  company: { name: string; city: string | null; sector: string | null };
  contactName: string | null;
  findings: Finding[];
  offer: string;
  pageUrl?: string; // no longer used: emails never link to a made page (6 Dec)
  tone?: Tone;
  about?: string | null; // what their own website says about them (tagline, services, address)
  newSite?: boolean; // no working website: the student offers to build a simple new one
}): Promise<Draft> {
  const { student, company, findings } = opts;
  const lead = leadFinding(findings);
  const hard = findings.filter((f) => f.hard).slice(0, 2);
  const facts = hard.map((f, i) => `${i === 0 ? "MAIN PROBLEM (lead with this one)" : "Second problem (optional, one short mention at most)"}: ${plainFact(f)}`).join("\n");
  const fix = fixFor(lead);
  const tone = opts.tone ?? "friendly";
  const goals = (student.goal ?? "").split(",");
  const why = goals.includes("freelance") ? WHY.freelance : (WHY[goals[0]] ?? WHY.internship);
  const kind = company.sector ? company.sector.toLowerCase() : "local businesses";
  const looking = `I was looking at ${kind}${company.city ? ` in ${company.city}` : ""} and checked their websites`;

  // First name only ("Hi Sapna,", not "Hi Sapna Sharma,"); doctors keep "Dr.".
  const greet = greeting(opts.contactName);
  const base = `You are writing a first cold email from a student to a small local business. It must read like a real, thoughtful person wrote it by hand for this one business: warm, clear, short and specific. Not a sales pitch, not a template, not stiff.

THE STUDENT
Full name: ${student.name}
Year: ${student.year_or_grad || "unknown, leave it out"}
About: ${student.bio || "a student"}
City: ${student.city || "unknown, leave it out"}
Why they're writing: ${why}
How they found this business: ${looking}
What they offer: ${opts.offer}

TONE: ${tone}. ${TONES[tone]}

THE BUSINESS
Name: ${company.name}${company.city ? `, ${company.city}` : ""}${company.sector ? ` (${company.sector})` : ""}
${opts.about ? `What their own website says about them (use ONE real detail from this, naturally, to show you actually looked; no praise, nothing invented):\n${opts.about}\n` : ""}What was found, by real tools. The email MUST be about the MAIN PROBLEM, with its numbers exactly as given; the owner sees that same problem first. Mention the second one in a few words only if it fits naturally, never instead of the main one. When it names Google's test, say it was Google's test, with the score exactly as given ("Google's phone speed test scores your site 28 out of 100"). Keep every number as given, in plain words a shop owner understands. No megabytes or technical terms. Never invent other facts, numbers, prices or praise:
${facts}

NO LINK: do not put any link or web address in the email. Everything they need is in the email itself.

HOW GOOD COLD EMAILS ARE WRITTEN (6 Dec: the shape sales teams have tested at scale, from Lavender's research, Josh Braun and "Predictable Revenue"): short and easy to read, about THEM not you, one specific observation with real proof, then a small question that's easy to say yes to. No meeting request in a first email.

RULES
- ${MIN_WORDS} to ${MAX_WORDS} words in the body, counting the greeting and sign-off. Aim for about ${tone === "short" ? 90 : 115}.
- Simple words a shop owner reads in 20 seconds. Short sentences. Contractions (I'm, you're, I'd).
- Start with exactly this greeting on its own line: ${greet}
- Then these short paragraphs, with a blank line between them:
  1. One or two sentences: "I'm" + full name, year and what they study, the city, and how you found them${opts.about ? ", with ONE real detail about their business from their website" : ""}. Not your life story.
  2. What I noticed: ${
    opts.newSite ? "their website doesn't work for visitors (the fact above)" : (/slow|speed|heavy/i.test(lead?.problem ?? "") ? "\"I ran your site through Google's phone speed test\" (never \"I opened it on my phone\": it's Google's standard test, the same for every site, not your own internet), then the MAIN PROBLEM above with its numbers" : "\"I had a look at your site\", then the MAIN PROBLEM above with its numbers")
  }, and in one sentence what that means for their customers. Kind and matter-of-fact, never blaming.
  3. The offer and ONE easy question: ${
    opts.newSite
      ? "I can build them a simple new website that works on phones (never say you've already made one, and no link). Then ask something easy like \"Want me to send you a short plan for it?\""
      : `I can ${fix} (never say you built a new site, a new version or a page for them). Then ask something easy like "Want me to send you the changes I'd make? It's a short, one-page summary."`
  }
  4. The easy no, on its own: if it's not for them, they can just reply "no" and you won't write again.
- Then a sign-off on its own lines: "Thanks," and on the next line the full name "${student.name}".
- Plain text only: no bullet points, no bold, no emojis, no markdown.
- Never "Dear Sir/Madam", "kindly", "I am writing to", "please find", "do the needful", "hope you're doing well", and no flattery.
- Never use these phrases: ${BANNED_PHRASES.map((p) => `"${p}"`).join(", ")}.
- Subject: 3 to 7 words, natural, sentence case, specific to them, like "A quick idea for ${company.name}'s website". No clickbait, no all-lowercase.

AN EXAMPLE OF THE STYLE (a different business with a different problem: copy the feel, never its facts, numbers or problem):
Hi Dr. Joshi,

I'm Aarryan, a second-year computer science student in Nagpur. I found your clinic while looking for physiotherapists in Dharampeth.

I had a look at your site, and 4 of the 18 links on your home page lead to an error page, so patients who tap them hit a dead end instead of your timings or fees.

I can fix those links and check the rest of the site for more. Want me to send you the changes I'd make? It's a short, one-page summary.

If it's not for you, just reply "no" and I won't write again.

Thanks,
Aarryan Parakh

Answer as JSON with "subject" and "body".`;

  let prompt = base;
  let last: Draft = { subject: "", body: "", passes: false, problems: ["Not written yet"] };
  for (let attempt = 0; attempt < 3; attempt++) {
    const out = await askJson<{ subject: string; body: string }>(prompt, schema, { temperature: 0.7 });
    const body = tidy(out.body, null);
    const failed = checkEmail(body).filter((c) => !c.ok);
    if (/https?:\/\/|www\./i.test(body)) failed.push({ label: "No links in the email", ok: false });
    if (!opts.newSite && !mentionsLead(body, lead)) failed.push({ label: `Lead with the main problem: ${lead?.problem} (${lead?.evidence})`, ok: false });
    last = { subject: out.subject.trim(), body, passes: failed.length === 0, problems: failed.map((c) => `${c.label}${c.detail ? ` (${c.detail})` : ""}`) };
    if (last.passes) return last;
    prompt = `${base}\n\nYour last draft broke these rules: ${last.problems.join("; ")}. Rewrite it so every rule passes.\nLast draft:\n${body}`;
  }
  return last;
}

// Small models sometimes return one long paragraph. Put the link on its own
// line so it is easy to tap, and keep blank lines to at most one.
function tidy(text: string, url: string | null): string {
  let body = text.replace(/\r\n/g, "\n").trim();
  const i = url ? body.indexOf(url) : -1;
  if (url && i >= 0) body = `${body.slice(0, i).trimEnd()}\n\n${url}\n\n${body.slice(i + url.length).replace(/^[.,;:!]+/, "").trimStart()}`;
  return body.replace(/\n{3,}/g, "\n\n").trim();
}
