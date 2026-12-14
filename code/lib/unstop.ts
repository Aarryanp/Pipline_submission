// Read live opportunities from Unstop (internships, jobs, hackathons,
// competitions) through Olostep. Unstop's own listing pages need a browser with
// cookies, but its public listing feed returns plain data, and Olostep fetches
// it for us (1 credit a page). Only type imports here, so scripts can run it.

import type { AuditCache } from "./site-audit";

export const UNSTOP_KINDS = [
  { value: "internships", label: "Internships" },
  { value: "jobs", label: "Jobs" },
  { value: "hackathons", label: "Hackathons" },
  { value: "competitions", label: "Competitions" },
] as const;
export type UnstopKind = (typeof UNSTOP_KINDS)[number]["value"];

export type Opportunity = {
  id: string; // "unstop:1841562"
  kind: UnstopKind;
  title: string;
  org: string;
  logo: string | null;
  url: string;
  skills: string[];
  roles: string[]; // Unstop's "work function", e.g. "Frontend Developer"
  pay: string | null; // "₹10,000 – ₹15,000 a month" or "Prizes worth ₹50,000"
  mode: "online" | "in person" | null;
  places: string[];
  deadline: string | null; // ISO date
  applicants: number | null;
  eligible: string[]; // "Undergraduate", "Postgraduate", "Freshers"…
  summary: string; // short plain-text description
  updatedAt: string | null;
};

export type UnstopPage = { kind: UnstopKind; search: string; page: number; lastPage: number; total: number; items: Opportunity[]; fetchedAt: string };

// How long a saved page stays fresh. Listings change during the day.
export const FRESH_MS = 6 * 60 * 60 * 1000;

export function feedUrl(kind: UnstopKind, search = "", page = 1, perPage = 20): string {
  const q = new URLSearchParams({ opportunity: kind, page: String(page), per_page: String(perPage), oppstatus: "open" });
  if (search.trim()) q.set("searchTerm", search.trim());
  return `https://unstop.com/api/public/opportunity/search-result?${q}`;
}

export function cacheKeyFor(kind: UnstopKind, search: string, page: number): string {
  return `unstop:${kind}:${search.trim().toLowerCase()}:${page}`;
}

// Olostep returns the feed wrapped in a small HTML page: <pre>{json}</pre>.
export function parseFeed(htmlOrJson: string): { lastPage: number; total: number; rows: Raw[] } | null {
  let text = htmlOrJson.trim();
  const pre = text.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  if (pre) text = decodeEntities(pre[1]);
  try {
    const j = JSON.parse(text);
    const d = j?.data;
    if (!d || !Array.isArray(d.data)) return null;
    return { lastPage: Number(d.last_page) || 1, total: Number(d.total) || d.data.length, rows: d.data };
  } catch {
    return null;
  }
}

type Raw = Record<string, unknown> & {
  id: number;
  title?: string;
  subtype?: string;
  type?: string;
  seo_url?: string;
  public_url?: string;
  details?: string;
  region?: string;
  logoUrl2?: string;
  organisation?: { name?: string; logoUrl?: string };
  required_skills?: { skill_name?: string; skill?: string }[];
  workfunction?: { name?: string }[];
  jobDetail?: { min_salary?: number | null; max_salary?: number | null; show_salary?: number; type?: string; locations?: { city?: string }[] } | null;
  prizes?: { cash?: number | null; currency?: string; rank?: string }[];
  locations?: { city?: string }[];
  address_with_country_logo?: { city?: string };
  end_date?: string;
  regnRequirements?: { end_regn_dt?: string };
  registerCount?: number;
  filters?: { name?: string; type?: string }[];
  updated_at?: string;
};

export function toOpportunity(r: Raw, kind: UnstopKind): Opportunity {
  const jd = r.jobDetail ?? null;
  const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
  let pay: string | null = null;
  if (jd?.show_salary && (jd.min_salary || jd.max_salary)) {
    const lo = jd.min_salary ?? jd.max_salary!;
    const hi = jd.max_salary ?? lo;
    pay = lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`;
    pay += kind === "jobs" && hi > 100000 ? " a year" : " a month";
  } else {
    const cash = (r.prizes ?? []).reduce((n, p) => n + (Number(p.cash) || 0), 0);
    if (cash > 0) pay = `Prizes worth ${money(cash)}`;
  }
  const places = [
    ...(r.locations ?? []).map((l) => l.city),
    ...(jd?.locations ?? []).map((l) => l.city),
    r.address_with_country_logo?.city,
  ].filter((c): c is string => !!c && !!c.trim());
  const online = r.region === "online" || jd?.type === "wfh";
  return {
    id: `unstop:${r.id}`,
    kind,
    title: (r.title ?? "Untitled").trim(),
    org: r.organisation?.name?.trim() || "Unknown organisation",
    logo: r.logoUrl2 || r.organisation?.logoUrl || null,
    url: r.seo_url || `https://unstop.com/${r.public_url ?? ""}`,
    skills: uniq((r.required_skills ?? []).map((s) => (s.skill_name || s.skill || "").trim()).filter(Boolean)).slice(0, 12),
    roles: uniq((r.workfunction ?? []).map((w) => (w.name ?? "").trim()).filter(Boolean)),
    pay,
    mode: online ? "online" : places.length || r.region === "offline" ? "in person" : null,
    places: uniq(places),
    deadline: r.regnRequirements?.end_regn_dt || r.end_date || null,
    applicants: typeof r.registerCount === "number" ? r.registerCount : null,
    eligible: uniq((r.filters ?? []).filter((f) => f.type === "eligible").map((f) => f.name ?? "").filter(Boolean)),
    summary: plainText(r.details ?? "").slice(0, 600),
    updatedAt: r.updated_at ?? null,
  };
}

export type UnstopOptions = {
  apiKey: string | null; // null = only use saved pages
  cache: AuditCache;
  log?: { url: string; credits: number; cached: boolean }[];
  now?: number;
  // When given, an old saved page is shown at once and refreshed in the
  // background (the server passes Next.js after()), so nobody waits for Olostep.
  background?: (job: () => Promise<unknown>) => void;
  // A page never read before: wait for Olostep (a search the student typed),
  // or, by default when background is given, show nothing for it now and
  // read it in the background so the screen never waits 10–90 seconds.
  waitForNew?: boolean;
};

// Pages being read in the background right now, so two visits don't pay twice.
const reading = new Set<string>();

// One page of open listings of one kind, optionally narrowed by a search word.
// Saved pages younger than FRESH_MS are reused; older ones are fetched again
// when a key is set, and still used if the new fetch fails.
export async function fetchUnstop(kind: UnstopKind, search: string, page: number, opts: UnstopOptions): Promise<UnstopPage | null> {
  const key = cacheKeyFor(kind, search, page);
  const now = opts.now ?? Date.now();
  const saved = (await opts.cache.get(key)) as UnstopPage | null;
  if (saved && (now - Date.parse(saved.fetchedAt) < FRESH_MS || !opts.apiKey)) {
    opts.log?.push({ url: key, credits: 0, cached: true });
    return saved;
  }
  if (!opts.apiKey) return null;
  if (!saved && opts.background && !opts.waitForNew) {
    if (!reading.has(key)) {
      reading.add(key);
      opts.background(() => fetchUnstop(kind, search, page, { ...opts, background: undefined, waitForNew: true }).finally(() => reading.delete(key)));
    }
    return null;
  }
  if (saved && opts.background) {
    opts.log?.push({ url: key, credits: 0, cached: true });
    opts.background(() => fetchUnstop(kind, search, page, { ...opts, background: undefined, cache: { get: async () => null, set: opts.cache.set } }));
    return saved;
  }
  const url = feedUrl(kind, search, page);
  try {
    // [Olostep] Scrapes API (html, 1 credit a page). Reads Unstop's public
    // listing feed (internships, jobs, hackathons, competitions) for Opportunities.
    // Jina Reader is only used if Olostep is busy or out of credits.
    const res = await fetch("https://api.olostep.com/v1/scrapes", {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url_to_scrape: url, formats: ["html"] }),
      signal: AbortSignal.timeout(90_000),
    });
    const json = (await res.json().catch(() => ({}))) as { result?: { html_content?: string } };
    opts.log?.push({ url, credits: 1, cached: false });
    let feed = res.ok ? parseFeed(json.result?.html_content ?? "") : null;
    // Olostep busy, out of credits or down: Jina reads the same feed.
    if (!feed && !res.ok) feed = parseFeed((await jinaRead(url, "html"))?.text ?? "");
    if (!feed) return saved ?? null;
    const out: UnstopPage = {
      kind,
      search: search.trim(),
      page,
      lastPage: feed.lastPage,
      total: feed.total,
      items: feed.rows.map((r) => toOpportunity(r, kind)),
      fetchedAt: new Date(now).toISOString(),
    };
    await opts.cache.set(key, out);
    return out;
  } catch {
    return saved ?? null;
  }
}

function uniq(a: string[]): string[] {
  const seen = new Set<string>();
  return a.filter((x) => {
    const k = x.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export function plainText(html: string): string {
  return decodeEntities(decodeEntities(html).replace(/<\/(p|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

// Backup reader (7 Dec): when Olostep is busy, out of credits or down, Jina
// Reader (r.jina.ai, free; JINA_API_KEY optional, lifts its ~20 pages a
// minute) opens the page in its own browser instead. Null if it can't.
export async function jinaRead(url: string, format: "html" | "markdown", waitMs = 0): Promise<{ text: string; title: string | null } | null> {
  const key = process.env.JINA_API_KEY?.trim();
  const res = await fetch(`https://r.jina.ai/${url}`, {
    headers: {
      Accept: "application/json",
      "X-Return-Format": format,
      ...(waitMs ? { "X-Timeout": String(Math.ceil(waitMs / 1000) + 10) } : {}),
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
    },
    signal: AbortSignal.timeout(45_000),
  }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as { data?: { content?: string; html?: string; title?: string } } | null;
  const text = String(body?.data?.content ?? body?.data?.html ?? "").trim();
  return text.length > 40 ? { text, title: body?.data?.title?.trim() || null } : null;
}
