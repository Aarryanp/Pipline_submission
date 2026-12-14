// Brief2Proof (5 Dec): when a student joins a hackathon or competition,
// Pipline reads its brief (the Unstop listing, a rules page, or a PDF),
// pulls out what the finished entry must contain, and later checks the
// team's submission against each of those requirements.
//
// The rule that keeps it honest, like the quality gate for pitches: every
// requirement and every "it's there" or "it conflicts" must come with a
// quote that really appears in the text we read. A quote we can't find turns
// the verdict into "Not sure". The model never gets the last word on facts.
//
// Only type imports, so scripts and tests can run this file directly.

export type ReqKind = "deliverable" | "rule" | "judging";
export type Requirement = {
  id: string; // "r1", "r2"…
  text: string; // one short checkable sentence
  kind: ReqKind;
  quote: string; // the brief's own words this came from
  owner: string | null; // a team member's id
  done: boolean; // ticked by the team
  added: "brief" | "team"; // read from the brief, or added by hand / by Pip
};

export type KeyDate = { label: string; date: string }; // date: YYYY-MM-DD
export type Member = { id: string; name: string; email: string; role: string };

export type Verdict = "shown" | "missing" | "conflicts" | "unsure";
export type CheckResult = { reqId: string; verdict: Verdict; quote: string; source: string; note: string };
export type CheckRun = {
  at: string;
  sources: { label: string; url: string | null }[];
  results: CheckResult[];
};

export type BriefSource = { kind: "unstop" | "link" | "pdf" | "example"; label: string; url: string | null };

export type Kit = {
  v: 1;
  token: string; // the private team link: /team/<token>
  sources: BriefSource[];
  brief: string; // the brief's text, as read (kept so requirements can be checked again)
  summary: string; // one or two sentences: what to build
  requirements: Requirement[];
  dates: KeyDate[];
  members: Member[];
  check: CheckRun | null;
  readAt: string;
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  shown: "Shown",
  missing: "Missing",
  conflicts: "Conflicts",
  unsure: "Not sure",
};

export const MAX_BRIEF = 24_000; // characters of brief text kept and sent to Gemini
export const MAX_EVIDENCE = 30_000; // characters of submission text sent to Gemini
export const MAX_REQS = 20;
export const MAX_MEMBERS = 8;

// ---------- Quotes must be real ----------

// Lower-case, straight quotes, single spaces, no markdown marks, so a quote
// still matches when the model tidied the spacing or dropped a ** or a link.
export function squash(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‛`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// True when the quote (at least 8 characters) appears in the text. Long
// quotes may be shortened with "..." by the model; each piece must appear.
export function quoteFound(quote: string, text: string): boolean {
  const q = squash(quote).replace(/^["']|["']$/g, "");
  if (q.length < 8) return false;
  const hay = squash(text);
  const pieces = q.split(/\s*(?:\.\.\.|…)\s*/).filter((p) => p.length >= 4);
  return pieces.length > 0 && pieces.every((p) => hay.includes(p));
}

// ---------- Reading the brief ----------

export function briefPrompt(title: string, org: string, text: string, today: string): string {
  return `You help a student team enter "${title}" by ${org}. Below is everything we could read about it: the listing and any rules pages or PDFs.

Pull out:
1. summary: one or two plain sentences on what teams must make or do.
2. requirements: what the final entry must contain or obey, so a team can tick each one off. Each is one short sentence a judge could check by looking at the submission, in the brief's own terms ("A public GitHub repository with a README", "Demo video under 3 minutes"). kind is:
   - "deliverable": something to hand in or show (repo, video, deck, live link, report)
   - "rule": a limit or condition on the entry (team size, file format, theme, tech that must or must not be used, original work)
   - "judging": what the entry is scored on
   Add a quote for each: the exact words from the text below that say it, copied character for character (8 to 200 characters). If the text doesn't say it, leave it out. Never invent requirements, numbers or dates. At most ${MAX_REQS}, most important first. Skip prizes, perks, sponsor names and how to register.
3. dates: deadlines and rounds that have a clear date, as { label, date } with date as YYYY-MM-DD. Today is ${today}. Leave out dates you'd have to guess.

TEXT:
${text.slice(0, MAX_BRIEF)}`;
}

export function briefSchema(): object {
  const S = { type: "STRING" };
  return {
    type: "OBJECT",
    properties: {
      summary: S,
      requirements: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { text: S, kind: { type: "STRING", enum: ["deliverable", "rule", "judging"] }, quote: S },
          required: ["text", "kind", "quote"],
        },
      },
      dates: { type: "ARRAY", items: { type: "OBJECT", properties: { label: S, date: S }, required: ["label", "date"] } },
    },
    required: ["summary", "requirements", "dates"],
  };
}

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// Keeps only requirements whose quote really is in the brief, drops repeats,
// and numbers them r1, r2…
export function cleanBrief(raw: unknown, brief: string): { summary: string; requirements: Requirement[]; dates: KeyDate[]; dropped: number } {
  const r = (raw ?? {}) as { summary?: unknown; requirements?: unknown; dates?: unknown };
  const seen = new Set<string>();
  const requirements: Requirement[] = [];
  let dropped = 0;
  for (const item of Array.isArray(r.requirements) ? r.requirements : []) {
    const text = clip(item?.text, 200);
    const quote = clip(item?.quote, 300);
    const kind: ReqKind = ["deliverable", "rule", "judging"].includes(item?.kind) ? item.kind : "deliverable";
    if (!text) continue;
    if (!quoteFound(quote, brief)) {
      dropped++;
      continue;
    }
    const k = squash(text);
    if (seen.has(k)) continue;
    seen.add(k);
    requirements.push({ id: `r${requirements.length + 1}`, text, kind, quote, owner: null, done: false, added: "brief" });
    if (requirements.length >= MAX_REQS) break;
  }
  const dates: KeyDate[] = [];
  for (const d of Array.isArray(r.dates) ? r.dates : []) {
    const label = clip(d?.label, 80);
    const date = clip(d?.date, 10);
    if (label && isDate(date) && !dates.some((x) => x.date === date && x.label === label)) dates.push({ label, date });
  }
  dates.sort((a, b) => a.date.localeCompare(b.date));
  return { summary: clip(r.summary, 400), requirements, dates: dates.slice(0, 8), dropped };
}

// ---------- Checking a submission ----------

export type Evidence = { label: string; url: string | null; text: string };

export function checkPrompt(reqs: Requirement[], evidence: Evidence[]): string {
  let budget = MAX_EVIDENCE;
  const parts = evidence.map((e) => {
    const t = e.text.slice(0, Math.max(0, budget));
    budget -= t.length;
    return `=== SOURCE: ${e.label} ===\n${t}`;
  });
  return `You check a hackathon team's submission against the event's requirements, like a strict but fair judge.

For each requirement, read the submission below and answer with:
- verdict "shown": the submission clearly shows it. quote = the exact words from the submission that show it.
- verdict "conflicts": the submission says something that goes against it. quote = those exact words.
- verdict "missing": you looked and it isn't there. quote = "".
- verdict "unsure": it might be there but you can't tell from this text (for example a video you can't watch). quote = "" or the closest words.
source = the SOURCE label the quote is from ("" if no quote). note = one short plain sentence a student understands: what you saw, or what to add.
Quotes must be copied character for character from the submission (8 to 200 characters). Never guess.

REQUIREMENTS:
${reqs.map((r) => `${r.id}: ${r.text}`).join("\n")}

SUBMISSION:
${parts.join("\n\n")}`;
}

export function checkSchema(): object {
  const S = { type: "STRING" };
  return {
    type: "OBJECT",
    properties: {
      results: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { reqId: S, verdict: { type: "STRING", enum: ["shown", "missing", "conflicts", "unsure"] }, quote: S, source: S, note: S },
          required: ["reqId", "verdict", "quote", "source", "note"],
        },
      },
    },
    required: ["results"],
  };
}

// The guardrail: "shown" or "conflicts" stands only if its quote is really
// in the submission we read. Otherwise it becomes "unsure". Requirements the
// model skipped come back as "unsure" too, so every requirement has a line.
export function cleanCheck(raw: unknown, reqs: Requirement[], evidence: Evidence[]): CheckResult[] {
  const list = Array.isArray((raw as { results?: unknown })?.results) ? (raw as { results: unknown[] }).results : [];
  const byId = new Map<string, CheckResult>();
  const all = evidence.map((e) => e.text).join("\n");
  for (const item of list as Record<string, unknown>[]) {
    const reqId = clip(item?.reqId, 10);
    if (!reqs.some((r) => r.id === reqId) || byId.has(reqId)) continue;
    let verdict: Verdict = ["shown", "missing", "conflicts", "unsure"].includes(item?.verdict as string) ? (item.verdict as Verdict) : "unsure";
    const quote = clip(item?.quote, 300);
    const sourceLabel = clip(item?.source, 80);
    let note = clip(item?.note, 240);
    const from = evidence.find((e) => e.label === sourceLabel);
    const real = quote && quoteFound(quote, from ? from.text : all);
    if ((verdict === "shown" || verdict === "conflicts") && !real) {
      verdict = "unsure";
      note = "The checker said this was there, but its quote isn't in the submission, so look at it yourself.";
    }
    byId.set(reqId, { reqId, verdict, quote: real ? quote : "", source: real ? sourceLabel || (evidence.find((e) => quoteFound(quote, e.text))?.label ?? "") : "", note });
  }
  return reqs.map((r) => byId.get(r.id) ?? { reqId: r.id, verdict: "unsure", quote: "", source: "", note: "Not checked. Run the check again." });
}

// ---------- The dashboard numbers ----------

export function progress(kit: Pick<Kit, "requirements" | "check">) {
  const total = kit.requirements.length;
  const done = kit.requirements.filter((r) => r.done).length;
  const verdicts = new Map((kit.check?.results ?? []).map((c) => [c.reqId, c.verdict]));
  const count = (v: Verdict) => kit.requirements.filter((r) => verdicts.get(r.id) === v).length;
  return { total, done, shown: count("shown"), missing: count("missing"), conflicts: count("conflicts"), unsure: count("unsure"), checked: Boolean(kit.check) };
}

// ---------- Small helpers ----------

// The next date that hasn't passed: a date from the brief, else the listing's deadline.
export function nextDate(dates: KeyDate[], deadline: string | null, now = Date.now()): KeyDate | null {
  const today = new Date(now).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const upcoming = dates.find((d) => d.date >= today);
  if (upcoming) return upcoming;
  if (deadline && Date.parse(deadline) >= now) return { label: "Registration closes", date: deadline.slice(0, 10) };
  return null;
}

export function dayText(date: string, now = Date.now()): string {
  const at = new Date(`${date}T12:00:00+05:30`);
  // Another year shows the year (7 Dec: "Wed, 1 Dec" was a date a year away).
  const otherYear = at.getFullYear() !== new Date(now).getFullYear();
  return at.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", ...(otherYear ? { year: "numeric" } : {}) });
}


export function newToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
}

export function nextReqId(reqs: Requirement[]): string {
  const n = reqs.reduce((m, r) => Math.max(m, Number(r.id.replace(/\D/g, "")) || 0), 0);
  return `r${n + 1}`;
}

export function nextMemberId(members: Member[]): string {
  const n = members.reduce((m, x) => Math.max(m, Number(x.id.replace(/\D/g, "")) || 0), 0);
  return `m${n + 1}`;
}

// A pasted link, made safe: https only, no passwords, at most 300 characters.
export function safeLink(input: string): string | null {
  let s = input.trim();
  if (!s || s.length > 300 || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s.replace(/^\/+/, "")}`;
  try {
    const u = new URL(s);
    if ((u.protocol !== "https:" && u.protocol !== "http:") || !u.hostname.includes(".") || u.username || u.password) return null;
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

// ---------- Changes to a kit (from the screen, or approved from Pip) ----------

export type KitChange =
  | { kind: "add_requirement"; text: string; reqKind?: ReqKind }
  | { kind: "edit_requirement"; id: string; text: string }
  | { kind: "remove_requirement"; id: string }
  | { kind: "set_done"; id: string; done: boolean }
  | { kind: "assign"; id: string; memberId: string | null }
  | { kind: "add_member"; name: string; role?: string; email?: string }
  | { kind: "remove_member"; id: string };

// Applies one change and returns the new kit, or an error in plain words.
// Never changes the kit it was given.
export function applyKitChange(kit: Kit, c: KitChange): { ok: true; kit: Kit } | { ok: false; message: string } {
  const reqs = kit.requirements;
  const has = (id: string) => reqs.some((r) => r.id === id);
  switch (c.kind) {
    case "add_requirement": {
      const text = clip(c.text, 200);
      if (!text) return { ok: false, message: "Write the requirement first." };
      if (reqs.length >= MAX_REQS + 10) return { ok: false, message: "That's a lot of requirements. Remove one first." };
      if (reqs.some((r) => squash(r.text) === squash(text))) return { ok: false, message: "That one is already on the list." };
      const kind: ReqKind = c.reqKind && ["deliverable", "rule", "judging"].includes(c.reqKind) ? c.reqKind : "deliverable";
      return { ok: true, kit: { ...kit, requirements: [...reqs, { id: nextReqId(reqs), text, kind, quote: "", owner: null, done: false, added: "team" }] } };
    }
    case "edit_requirement": {
      const text = clip(c.text, 200);
      if (!has(c.id) || !text) return { ok: false, message: "Couldn't find that requirement." };
      return { ok: true, kit: { ...kit, requirements: reqs.map((r) => (r.id === c.id ? { ...r, text } : r)) } };
    }
    case "remove_requirement":
      if (!has(c.id)) return { ok: false, message: "Couldn't find that requirement." };
      return {
        ok: true,
        kit: { ...kit, requirements: reqs.filter((r) => r.id !== c.id), check: kit.check ? { ...kit.check, results: kit.check.results.filter((x) => x.reqId !== c.id) } : null },
      };
    case "set_done":
      if (!has(c.id)) return { ok: false, message: "Couldn't find that requirement." };
      return { ok: true, kit: { ...kit, requirements: reqs.map((r) => (r.id === c.id ? { ...r, done: Boolean(c.done) } : r)) } };
    case "assign":
      if (!has(c.id)) return { ok: false, message: "Couldn't find that requirement." };
      if (c.memberId && c.memberId !== ME && !kit.members.some((m) => m.id === c.memberId)) return { ok: false, message: "Add that person to the team first." };
      return { ok: true, kit: { ...kit, requirements: reqs.map((r) => (r.id === c.id ? { ...r, owner: c.memberId } : r)) } };
    case "add_member": {
      const name = clip(c.name, 60);
      const email = clip(c.email, 120);
      if (!name) return { ok: false, message: "Add a name." };
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "That email doesn't look right." };
      if (kit.members.length >= MAX_MEMBERS) return { ok: false, message: `A team can have up to ${MAX_MEMBERS} people here.` };
      if (kit.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) return { ok: false, message: `${name} is already on the team.` };
      return { ok: true, kit: { ...kit, members: [...kit.members, { id: nextMemberId(kit.members), name, email, role: clip(c.role, 40) }] } };
    }
    case "remove_member":
      if (!kit.members.some((m) => m.id === c.id)) return { ok: false, message: "Couldn't find that person." };
      return {
        ok: true,
        kit: { ...kit, members: kit.members.filter((m) => m.id !== c.id), requirements: reqs.map((r) => (r.owner === c.id ? { ...r, owner: null } : r)) },
      };
    default:
      return { ok: false, message: "That change isn't possible." };
  }
}

// The student who joined is always on the team as "me"; members are the others.
export const ME = "me";
export const memberName = (kit: Pick<Kit, "members">, id: string | null, me = "You") => (id === ME ? me : (kit.members.find((m) => m.id === id)?.name ?? null));
