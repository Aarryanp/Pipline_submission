// Server only (uses secret keys through lib/gemini and lib/olostep).
import { askJson, hasAI } from "@/lib/gemini";
import { readPage } from "@/lib/olostep";
import { readCache, writeCache } from "@/lib/agent/cache";
import { olostepLive } from "@/lib/agent/settings";
import { feedUrl, jinaRead, plainText, type Opportunity } from "@/lib/unstop";
import {
  MAX_BRIEF,
  briefPrompt,
  briefSchema,
  checkPrompt,
  checkSchema,
  cleanBrief,
  cleanCheck,
  newToken,
  type BriefSource,
  type CheckRun,
  type Evidence,
  type Kit,
  type Requirement,
} from "@/lib/brief2proof";

// The server half of Brief2Proof: reading the brief (Olostep for pages,
// Gemini for PDFs) and asking Gemini to pull requirements and check a
// submission. lib/brief2proof.ts holds the rules that check its answers.

export const MAX_PDF = 4 * 1024 * 1024; // next.config.ts allows 4 MB forms
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// The listing's own fields, always available (even from a saved feed page).
export function listingText(o: Opportunity): string {
  return [
    `${o.title} by ${o.org}`,
    o.deadline ? `Registration deadline: ${o.deadline.slice(0, 10)}` : "",
    o.mode ? `Mode: ${o.mode}` : "",
    o.skills.length ? `Skills: ${o.skills.join(", ")}` : "",
    o.eligible.length ? `Open to: ${o.eligible.join(", ")}` : "",
    o.summary,
  ]
    .filter(Boolean)
    .join("\n");
}

// Every long text field in Unstop's answer (details, rules, round
// descriptions), turned into plain text. Unstop's field names vary between
// kinds of listing, so this looks for them by name instead of by position.
function collectText(v: unknown, out: string[], depth = 0): void {
  if (depth > 6 || out.join("").length > MAX_BRIEF) return;
  if (Array.isArray(v)) v.forEach((x) => collectText(x, out, depth + 1));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      if (typeof x === "string" && /^(details|description|rules|guidelines|eligibility|title|start_date|end_date|name)$/i.test(k) && x.trim().length > 3) {
        const t = /<[a-z]/i.test(x) ? plainText(x) : x.trim();
        if (/date/i.test(k)) out.push(`${k.replace(/_/g, " ")}: ${t.slice(0, 10)}`);
        else if (t.length > 3) out.push(t);
      } else if (typeof x === "object") collectText(x, out, depth + 1);
    }
  }
}

async function olostepJson(url: string): Promise<unknown | null> {
  const key = `unstop-brief:${url}`;
  const saved = await readCache<{ json: unknown }>(key).catch(() => null);
  if (saved?.ok) return saved.data.json;
  if (!olostepLive() || !process.env.OLOSTEP_API_KEY) return null;
  try {
    // [Olostep] Scrapes API (html). Fetches a hackathon's full rules from
    // Unstop so Brief2Proof can turn them into a team checklist with quotes.
    const res = await fetch("https://api.olostep.com/v1/scrapes", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OLOSTEP_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url_to_scrape: url, formats: ["html"] }),
      signal: AbortSignal.timeout(60_000),
    });
    const body = (await res.json().catch(() => ({}))) as { result?: { html_content?: string } };
    // Olostep busy, out of credits or down: Jina reads the same page.
    let text = (res.ok ? (body.result?.html_content ?? "") : ((await jinaRead(url, "html"))?.text ?? "")).trim();
    const pre = text.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
    if (pre) text = pre[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const json = JSON.parse(text);
    await writeCache(key, "unstop", true, { json }).catch(() => {});
    return json;
  } catch {
    return null;
  }
}

// The full Unstop brief for one listing (1 Olostep credit, saved for good).
// Unstop's public detail answer has the rules and rounds; if it doesn't come
// back, the listing feed (searched by title) still has the full description.
export async function readUnstopBrief(o: Opportunity): Promise<string | null> {
  const id = o.id.replace("unstop:", "");
  if (!/^\d+$/.test(id)) return null;
  const detail = await olostepJson(`https://unstop.com/api/public/competition/${id}`);
  const parts: string[] = [];
  const d = (detail as { data?: { competition?: unknown } })?.data?.competition;
  if (d) collectText(d, parts);
  if (parts.join("").length < 400) {
    const feed = (await olostepJson(feedUrl(o.kind, o.title.slice(0, 60), 1, 10))) as { data?: { data?: { id?: number; details?: string }[] } } | null;
    const row = feed?.data?.data?.find((r) => String(r.id) === id);
    if (row?.details) parts.push(plainText(row.details));
  }
  const text = [...new Set(parts)].join("\n").trim();
  return text.length > 200 ? text.slice(0, MAX_BRIEF) : null;
}

// A rules page or a submission link, read as text by Olostep (1 credit, saved).
export async function readLinkText(url: string): Promise<{ ok: true; text: string } | { ok: false; message: string }> {
  // [Olostep] Reads a hackathon brief from any web page for Brief2Proof.
  const page = await readPage(url);
  if (page.status === "not_read") return { ok: false, message: "Reading links is switched off right now (OLOSTEP_LIVE)." };
  if (page.status === "failed") return { ok: false, message: `That link didn't open (${page.error.slice(0, 80)}).` };
  if (page.markdown.replace(/\s+/g, " ").length < 80) return { ok: false, message: "That page has almost no text to read." };
  return { ok: true, text: page.markdown };
}

// A PDF, written out as plain text by Gemini, so quotes can be checked
// against it like any page. We don't keep the file.
export async function pdfText(file: File): Promise<{ ok: true; text: string } | { ok: false; message: string }> {
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return { ok: false, message: "Add it as a PDF." };
  if (file.size > MAX_PDF) return { ok: false, message: "That PDF is over 4 MB. Try a smaller copy." };
  if (!hasAI()) return { ok: false, message: "Reading PDFs is switched off right now (no AI key is set)." };
  try {
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const out = await askJson<{ text?: string }>(
      "Write out all the text in this PDF exactly as it is written, in reading order. Keep headings and list items on their own lines. Describe nothing; only copy the words. For a picture with no words, write [picture].",
      { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] },
      { temperature: 0, files: [{ mimeType: "application/pdf", data }], timeoutMs: 60_000 },
    );
    const text = (out.text ?? "").trim();
    return text.length > 40 ? { ok: true, text } : { ok: false, message: "We couldn't read any text in that PDF." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Couldn't read that PDF right now." };
  }
}

// Turns the brief's text into requirements and dates. Requirements the team
// added by hand (or ticked, or gave an owner) are kept.
export async function readRequirements(o: Opportunity, brief: string, keep: Requirement[] = []): Promise<{ summary: string; requirements: Requirement[]; dates: Kit["dates"]; dropped: number }> {
  const raw = await askJson<unknown>(briefPrompt(o.title, o.org, brief, today()), briefSchema(), { temperature: 0.1, timeoutMs: 60_000 });
  const fresh = cleanBrief(raw, brief);
  const mine = keep.filter((r) => r.added === "team");
  const old = new Map(keep.filter((r) => r.added === "brief").map((r) => [r.text.toLowerCase(), r]));
  const merged: Requirement[] = [];
  for (const r of fresh.requirements) {
    const before = old.get(r.text.toLowerCase());
    merged.push({ ...r, owner: before?.owner ?? null, done: before?.done ?? false });
  }
  const all = [...merged, ...mine].map((r, i) => ({ ...r, id: `r${i + 1}` }));
  return { summary: fresh.summary, requirements: all, dates: fresh.dates, dropped: fresh.dropped };
}

// A brand-new kit for a listing the student just joined.
export function emptyKit(sources: BriefSource[], brief: string): Kit {
  return { v: 1, token: newToken(), sources, brief, summary: "", requirements: [], dates: [], members: [], check: null, readAt: new Date().toISOString() };
}

// Checks the submission (links and/or a PDF's text) against every requirement.
export async function checkSubmission(reqs: Requirement[], evidence: Evidence[]): Promise<CheckRun> {
  const raw = await askJson<unknown>(checkPrompt(reqs, evidence), checkSchema(), { temperature: 0.1, timeoutMs: 60_000 });
  return {
    at: new Date().toISOString(),
    sources: evidence.map((e) => ({ label: e.label, url: e.url })),
    results: cleanCheck(raw, reqs, evidence),
  };
}
