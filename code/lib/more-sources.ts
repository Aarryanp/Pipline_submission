// More places to find opportunities, besides Unstop (6 Dec):
// - Internshala: internships and jobs (public listing pages)
// - Devfolio: open hackathons (its page is drawn by JavaScript, so Olostep
//   opens it in a real browser and waits a moment before reading it)
// Both are read through Olostep (1 credit a page), saved for 6 hours and shared
// by every student, exactly like Unstop pages. Only type imports here, so tests
// and scripts can run it.

import type { Opportunity, UnstopKind, UnstopOptions, UnstopPage } from "./unstop";

// Same as Unstop: a saved page is fresh for 6 hours.
const FRESH_MS = 6 * 60 * 60 * 1000;
const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const plainText = (html: string) => decode(html.replace(/<[^>]+>/g, " "));

export type SourceName = "unstop" | "internshala" | "devfolio" | "wellfound" | "ncs";
type Extra = Exclude<SourceName, "unstop">;

// Where a listing came from, for the label on each card.
export function sourceOf(o: Pick<Opportunity, "id">): SourceName {
  const s = o.id.split(":")[0];
  return s === "internshala" || s === "devfolio" || s === "wellfound" || s === "ncs" ? s : "unstop";
}
// The ?o= part of an Opportunities link: just the number for Unstop (old
// links keep working), the whole id for the others.
export const listingParam = (id: string) => (id.startsWith("unstop:") ? id.slice(7) : id);
export const listingIdFromParam = (o: string) => (o.includes(":") ? o : `unstop:${o}`);
export const isListingId = (id: unknown) => typeof id === "string" && /^(unstop|internshala|devfolio|wellfound|ncs):[\w-]+$/.test(id);

export const SOURCE_LABEL: Record<SourceName, string> = { unstop: "Unstop", internshala: "Internshala", devfolio: "Devfolio", wellfound: "Wellfound", ncs: "NCS" };

// Which extra sources have each kind. Competitions are Unstop only.
export function extraSourcesFor(kind: UnstopKind): Extra[] {
  if (kind === "internships") return ["internshala", "ncs"];
  if (kind === "jobs") return ["internshala", "wellfound", "ncs"];
  if (kind === "hackathons") return ["devfolio"];
  return [];
}

const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9+#.]+/g, "-").replace(/^-+|-+$/g, "");

export function internshalaUrl(kind: "internships" | "jobs", search = ""): string {
  const word = slug(search);
  return word ? `https://internshala.com/${kind}/keywords-${word}/` : `https://internshala.com/${kind}/`;
}
export const DEVFOLIO_URL = "https://devfolio.co/hackathons/open";
// Wellfound (startup jobs): a role page for a search word ("web developer"),
// or every startup job in India. An unknown role sends you to the India page.
export function wellfoundUrl(search = ""): string {
  const word = slug(search).replace(/[+#.]/g, "");
  return word ? `https://wellfound.com/role/l/${word}/india` : "https://wellfound.com/location/india";
}

// NCS (ncs.gov.in, the government's National Career Service, 7 Dec): its
// job search, internships and jobs on one page. Drawn by JavaScript, so
// Olostep waits for it. Its own data feed is locked (encrypted requests).
export function ncsUrl(search = ""): string {
  const word = search.trim();
  return word ? `https://ncs.gov.in/job-listing?keyword=${encodeURIComponent(word)}` : "https://ncs.gov.in/job-listing";
}

export function extraCacheKey(source: Extra, kind: UnstopKind, search: string): string {
  if (source === "ncs") return `ncs:${kind}:${search.trim().toLowerCase()}`;
  // Devfolio has no search on its page: one saved page for everyone.
  if (source === "devfolio") return "devfolio:hackathons:open";
  if (source === "wellfound") return `wellfound:${search.trim().toLowerCase()}`;
  return `internshala:${kind}:${search.trim().toLowerCase()}`;
}

// ---- Internshala ---------------------------------------------------------

const text = (s: string | undefined) => (s ? plainText(s).replace(/\s+/g, " ").trim() : "");

export function parseInternshala(html: string, kind: "internships" | "jobs"): Opportunity[] {
  const out: Opportunity[] = [];
  const starts = [...html.matchAll(/<div[^>]*\binternshipid="(\d+)"[^>]*>/g)];
  for (let i = 0; i < starts.length; i++) {
    const m = starts[i];
    const card = html.slice(m.index!, starts[i + 1]?.index ?? m.index! + 12000);
    const id = m[1];
    const href = m[0].match(/data-href="([^"]+)"/)?.[1] ?? card.match(/class="job-title-href"[^>]*href="([^"]+)"/)?.[1] ?? card.match(/href="([^"]+)"[^>]*class="job-title-href"/)?.[1];
    const title = text(card.match(/job-title-href[^>]*>([\s\S]*?)<\/a>/)?.[1]);
    if (!title) continue;
    const org = text(card.match(/class="company-name"[^>]*>([\s\S]*?)<\/p>/)?.[1]) || "Unknown organisation";
    const logoSrc = card.match(/class="internship_logo"[\s\S]*?<img[^>]*src="([^"]+)"/)?.[1] ?? null;
    const logo = logoSrc && !/placeholder/.test(logoSrc) ? new URL(logoSrc, "https://internshala.com").href : null;
    const locBlock = card.match(/class="row-1-item locations"[^>]*>([\s\S]*?)<\/(p|div)>/)?.[1] ?? "";
    const places = [...locBlock.matchAll(/<a[^>]*>([^<]+)<\/a>/g)].map((x) => text(x[1])).filter(Boolean);
    const wfh = places.some((p) => /work from home/i.test(p));
    const hybrid = /\(Hybrid\)/i.test(locBlock);
    const moneyRow = card.match(/ic-16-money[\s\S]*?<\/div>/)?.[0] ?? "";
    let pay = text(moneyRow.match(/class="stipend"[^>]*>([^<]+)</)?.[1]) || text(moneyRow.match(/class="mobile"[^>]*>([^<]+)</)?.[1]) || text(moneyRow.match(/<span[^>]*>([^<]+)</)?.[1]) || null;
    if (pay) pay = pay.replace(/^₹\s*/, "₹").replace(/\s*\/\s*month/i, " a month").replace(/\s*\/\s*year/i, " a year");
    if (pay && /unpaid/i.test(pay)) pay = "Unpaid";
    const skills = [...card.matchAll(/class="job_skill"[^>]*>([^<]+)</g)].map((x) => text(x[1])).filter(Boolean);
    const roles = [...card.matchAll(/class="category_name"[^>]*>([\s\S]*?)<\/div>/g)].map((x) => text(x[1])).filter(Boolean);
    const about = text(card.match(/class="about_job"[\s\S]*?class="text"[^>]*>([\s\S]*?)<\/div>/)?.[1]);
    const extra = [
      card.match(/ic-16-calendar[\s\S]*?<span[^>]*>([^<]+)</)?.[1]?.trim(),
      card.match(/ic-16-briefcase[\s\S]*?<span[^>]*>([^<]+)</)?.[1]?.trim(),
      card.match(/ic-16-reschedule[\s\S]*?<span[^>]*>([^<]+)</)?.[1]?.trim(),
    ].filter(Boolean);
    out.push({
      id: `internshala:${id}`,
      kind,
      title,
      org,
      logo,
      url: href ? new URL(href, "https://internshala.com").href : internshalaUrl(kind),
      skills: dedupe(skills).slice(0, 12),
      roles: dedupe(roles).slice(0, 4),
      pay,
      mode: wfh ? "online" : places.length ? "in person" : null,
      places: dedupe(places.filter((p) => !/work from home/i.test(p)).map((p) => (hybrid ? `${p} (hybrid)` : p))),
      deadline: null,
      applicants: null,
      eligible: kind === "jobs" && /fresher|no experience/i.test(card) ? ["Freshers"] : [],
      summary: [extra.join(" · "), about].filter(Boolean).join("\n").slice(0, 600),
      updatedAt: null,
    });
  }
  return out;
}

// ---- Devfolio --------------------------------------------------------------

const NOT_HACKATHONS = new Set(["guide", "status", "www", "api", "assets", "org", "docs", "blog"]);

// The open hackathons page, after Olostep has opened it in a browser. Each
// card starts with a link to <name>.devfolio.co holding an <h3> title.
export function parseDevfolio(html: string): Opportunity[] {
  const out: Opportunity[] = [];
  const re = /<a[^>]*href="https:\/\/([a-z0-9-]+)\.devfolio\.co\/?"[^>]*>\s*<h3[^>]*>([\s\S]*?)<\/h3>/g;
  const starts = [...html.matchAll(re)].filter((m) => !NOT_HACKATHONS.has(m[1]));
  const seen = new Set<string>();
  for (let i = 0; i < starts.length; i++) {
    const m = starts[i];
    const sub = m[1];
    if (seen.has(sub)) continue;
    seen.add(sub);
    const card = html.slice(m.index!, starts[i + 1]?.index ?? m.index! + 6000);
    const words = [...card.matchAll(/>([^<>]+)</g)].map((x) => text(x[1])).filter(Boolean);
    const title = text(m[2]);
    const themeAt = words.findIndex((w) => /^theme$/i.test(w));
    const themes: string[] = [];
    if (themeAt >= 0)
      for (const w of words.slice(themeAt + 1)) {
        if (/participating|^online$|^offline$|^open$|^starts|apply/i.test(w)) break;
        if (!/no restrictions/i.test(w)) themes.push(w);
      }
    const joined = words.find((w) => /participating/i.test(w));
    const count = joined ? Number(joined.replace(/[^\d]/g, "")) : NaN;
    const online = words.some((w) => /^online$/i.test(w));
    const offline = words.some((w) => /^offline$/i.test(w));
    const startsOn = words.find((w) => /^starts\s/i.test(w));
    out.push({
      id: `devfolio:${sub}`,
      kind: "hackathons",
      title,
      org: "Devfolio",
      logo: null,
      url: `https://${sub}.devfolio.co/`,
      skills: [],
      roles: themes.slice(0, 4),
      pay: null,
      mode: online ? "online" : offline ? "in person" : null,
      places: [],
      deadline: null,
      applicants: Number.isFinite(count) && count > 0 ? count : null,
      eligible: [],
      summary: [themes.length ? `Theme: ${themes.join(", ")}` : "Open theme", startsOn ? startsOn.replace(/^starts/i, "Starts") : "", joined ?? ""].filter(Boolean).join(" · "),
      updatedAt: null,
    });
  }
  return out;
}

// ---- Wellfound -------------------------------------------------------------

type ApolloRow = Record<string, unknown> & { __typename?: string; __ref?: string };

// Wellfound's page carries its listings as data (__NEXT_DATA__): each
// startup with its highlighted jobs.
export function parseWellfound(html: string): Opportunity[] {
  const m = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return [];
  let data: Record<string, ApolloRow>;
  try {
    const j = JSON.parse(m[1]);
    data = j?.props?.pageProps?.apolloState?.data ?? j?.props?.apolloState?.data ?? {};
  } catch {
    return [];
  }
  const out: Opportunity[] = [];
  const seen = new Set<string>();
  for (const s of Object.values(data)) {
    if (s?.__typename !== "StartupResult") continue;
    const refs = (s.highlightedJobListings as { __ref?: string }[] | undefined) ?? [];
    for (const r of refs) {
      const job = r.__ref ? data[r.__ref] : null;
      if (!job || seen.has(String(job.id))) continue;
      seen.add(String(job.id));
      const title = String(job.title ?? "").trim();
      if (!title) continue;
      const places = Array.isArray(job.locationNames) ? (job.locationNames as string[]).filter(Boolean) : [];
      const remote = job.remote === true || (job.remoteConfig as { kind?: string } | undefined)?.kind === "REMOTE_ONLY";
      const minYears = typeof job.yearsExperienceMin === "number" ? job.yearsExperienceMin : null;
      const posted = typeof job.liveStartAt === "number" ? new Date(job.liveStartAt * 1000).toISOString() : null;
      const size = String(s.companySize ?? "").replace(/^SIZE_/, "").replace("_", "–").replace("PLUS", "+");
      out.push({
        id: `wellfound:${job.id}`,
        kind: job.jobType === "internship" ? "internships" : "jobs",
        title,
        org: String(s.name ?? "A startup").trim(),
        logo: typeof s.logoUrl === "string" ? s.logoUrl : null,
        url: `https://wellfound.com/jobs/${job.id}-${job.slug ?? "job"}`,
        skills: [],
        roles: typeof job.primaryRoleTitle === "string" ? [job.primaryRoleTitle] : [],
        pay: typeof job.compensation === "string" && job.compensation.trim() ? job.compensation.trim() : null,
        mode: remote ? "online" : places.length ? "in person" : null,
        places,
        deadline: null,
        applicants: null,
        eligible: minYears === 0 ? ["Freshers"] : [],
        summary: [typeof s.highConcept === "string" ? s.highConcept : "", [size && `${size} people`, minYears !== null ? `${minYears}+ years of experience` : ""].filter(Boolean).join(" · ")].filter(Boolean).join("\n"),
        updatedAt: posted,
      });
    }
  }
  return out;
}

// ---- NCS -------------------------------------------------------------------

// "₹3.0 - ₹4.5 LPA" reads as "₹3–4.5 lakh a year".
export function ncsPay(salary: string): string {
  const m = salary.match(/₹\s*([\d.]+)\s*-\s*₹\s*([\d.]+)\s*LPA/i);
  if (!m) return salary.replace(/ LPA$/, " lakh a year");
  const n = (x: string) => String(Number(x));
  return n(m[1]) === n(m[2]) ? `₹${n(m[1])} lakh a year` : `₹${n(m[1])}–${n(m[2])} lakh a year`;
}

// "Earn from home, DM me" posts: NCS lets anyone post, so these are left out.
const NCS_SPAM = /earn(ing)? from home|ghar baithe|dm for|housewife|government (approved|registered)|registered project|earning potential|seats limited|whatsapp|telegram|no investment|daily payout|data entry from home|join (my|our) team.*income|not in india|urgent hiring !!!/i;

const shortHash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

// The job search page, after it has been drawn: one card per post. The
// cards carry no link, so each one links to an NCS search for its title.
export function parseNcs(html: string): Opportunity[] {
  const out: Opportunity[] = [];
  const parts = html.split(/<div[^>]*class="card mb-3[^"]*"[^>]*>/).slice(1);
  for (const card of parts) {
    const title = text(card.match(/class="[^"]*job-title[^"]*"[^>]*>([\s\S]*?)<\/h6>/)?.[1]);
    if (!title) continue;
    const spans = [...(card.match(/class="[^"]*\blocation mb-2[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "").matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map((m) => m[1]);
    const place = text(spans.find((x) => /geo-alt/.test(x)));
    const org = text(spans.find((x) => /buildings/.test(x))) || "Unknown organisation";
    const years = text(spans.find((x) => /briefcase/.test(x)));
    const about = text(card.match(/What do you need for this opportunity\?<\/p>\s*<div[^>]*>([\s\S]*?)<\/div>/)?.[1]);
    if (NCS_SPAM.test(`${title} ${about}`)) continue;
    const badges = [...card.matchAll(/class="custom-badge[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => text(m[1])).filter((b) => b && b !== "N/A");
    const type = badges.find((b) => /^(FULL_TIME|PART_TIME|INTERNSHIP|CONTRACT\w*|FREELANCE)$/.test(b)) ?? "";
    const tags = badges.filter((b) => b !== type);
    const ago = text(card.match(/class="post-date"[^>]*>([\s\S]*?)<\/small>/)?.[1]);
    const applied = Number(text(card.match(/>\s*([\d,]+) applicants?\s*</)?.[1]).replace(/,/g, ""));
    const salary = text(card.match(/class="salary[^"]*"[^>]*>([\s\S]*?)<\/small>/)?.[1]) || null;
    const days = Number(ago.match(/(\d+) days? ago/)?.[1]);
    out.push({
      id: `ncs:${shortHash(`${title}|${org}|${place}|${about.slice(0, 80)}`)}`,
      kind: type === "INTERNSHIP" ? "internships" : "jobs",
      title,
      org: org.replace(/\s*\(On behalf of Confidential\)/i, ""),
      logo: null,
      url: ncsUrl(title),
      // Badges after the type: sector, area ("IT", "Other"), then skills.
      skills: tags.slice(2, 12),
      roles: [],
      pay: salary && !/₹0(\.0)? - ₹0(\.0)?/.test(salary) ? ncsPay(salary) : null,
      mode: /work from home|remote/i.test(`${title} ${about}`) ? "online" : place ? "in person" : null,
      places: place ? [place.charAt(0) + place.slice(1).toLowerCase()] : [],
      deadline: null,
      applicants: Number.isFinite(applied) && applied > 0 ? applied : null,
      eligible: /^0 years/.test(years) ? ["Freshers"] : [],
      summary: [[type.replace("_", " ").toLowerCase(), years, ago].filter(Boolean).join(" · "), about].filter(Boolean).join("\n").slice(0, 600),
      updatedAt: Number.isFinite(days) ? new Date(Date.now() - days * 86_400_000).toISOString() : null,
    });
  }
  return out;
}

// ---- Reading a page (shared by all) --------------------------------------

const reading = new Set<string>();

// Same rules as fetchUnstop: saved pages younger than 6 hours are reused; an
// older one is shown at once and refreshed in the background; a page never
// read before is read in the background unless the student typed a search.
export async function fetchExtra(source: Extra, kind: UnstopKind, search: string, opts: UnstopOptions): Promise<UnstopPage | null> {
  if (!extraSourcesFor(kind).includes(source)) return null;
  // Devfolio's page can't be searched; only use it for the plain newest list.
  if (source === "devfolio" && search.trim()) return null;
  const key = extraCacheKey(source, kind, search);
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
      opts.background(() => fetchExtra(source, kind, search, { ...opts, background: undefined, waitForNew: true }).finally(() => reading.delete(key)));
    }
    return null;
  }
  if (saved && opts.background) {
    opts.log?.push({ url: key, credits: 0, cached: true });
    opts.background(() => fetchExtra(source, kind, search, { ...opts, background: undefined, cache: { get: async () => null, set: opts.cache.set } }));
    return saved;
  }
  const url = source === "devfolio" ? DEVFOLIO_URL : source === "wellfound" ? wellfoundUrl(search) : source === "ncs" ? ncsUrl(search) : internshalaUrl(kind as "internships" | "jobs", search);
  const waitMs = source === "devfolio" ? 3000 : source === "ncs" ? 4000 : 0;
  try {
    // [Olostep] Scrapes API with wait_before_scraping. Opens Internshala,
    // Devfolio, Wellfound and NCS (ncs.gov.in) in a real browser, so pages drawn
    // by JavaScript are fully loaded before they are read for Opportunities.
    const res = await fetch("https://api.olostep.com/v1/scrapes", {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url_to_scrape: url, formats: ["html"], ...(waitMs ? { wait_before_scraping: waitMs } : {}) }),
      signal: AbortSignal.timeout(90_000),
    });
    const json = (await res.json().catch(() => ({}))) as { result?: { html_content?: string } };
    opts.log?.push({ url, credits: 1, cached: false });
    // Olostep busy, out of credits or down: Jina opens the same page.
    const html = res.ok ? (json.result?.html_content ?? "") : ((await jinaRead(url, "html", waitMs))?.text ?? "");
    // NCS and Wellfound pages hold both kinds: only this kind's are kept
    // (NCS is saved per kind, so the other kind reads its own copy).
    const items =
      source === "devfolio" ? parseDevfolio(html) : source === "wellfound" ? parseWellfound(html).filter((o) => o.kind === kind) : source === "ncs" ? parseNcs(html).filter((o) => o.kind === kind) : parseInternshala(html, kind as "internships" | "jobs");
    // Nothing readable: keep the old page rather than saving an empty one.
    if (!items.length) return saved ?? null;
    const out: UnstopPage = { kind, search: search.trim(), page: 1, lastPage: 1, total: items.length, items, fetchedAt: new Date(now).toISOString() };
    await opts.cache.set(key, out);
    return out;
  } catch {
    return saved ?? null;
  }
}

// The same listing on two sites (same role at the same company) shows once,
// keeping the first one (Unstop pages come first).
export function dedupeOpportunities(list: Opportunity[]): Opportunity[] {
  const seen = new Set<string>();
  const norm = (s: string) => s.toLowerCase().replace(/\b(pvt|private|ltd|limited|llp|inc)\b/g, "").replace(/[^a-z0-9]+/g, "");
  return list.filter((o) => {
    const k = `${o.kind}|${norm(o.title)}|${norm(o.org === "Devfolio" ? "" : o.org)}`;
    if (seen.has(o.id) || seen.has(k)) return false;
    seen.add(o.id);
    seen.add(k);
    return true;
  });
}

function dedupe(a: string[]): string[] {
  const seen = new Set<string>();
  return a.filter((x) => {
    const k = x.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// Backup reader (7 Dec): when Olostep is busy, out of credits or down, Jina
// Reader (r.jina.ai, free; JINA_API_KEY optional, lifts its ~20 pages a
// minute) opens the page in its own browser instead. Null if it can't.
async function jinaRead(url: string, format: "html" | "markdown", waitMs = 0): Promise<{ text: string; title: string | null } | null> {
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
