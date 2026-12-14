// Olostep site audit: the engine of Pipline.
//
// For one business website it asks Olostep to:
//   1. map the site        (Maps: every page address on the site)
//   2. read the home page  (Scrape: text, a screenshot, and every link on it)
//   3. read key pages      (Scrape: contact, about, services, appointments)
//   4. pull contacts       (Parsers: ready-made email and social-link extractors)
//   5. pull their content  (Structured read: services, hours, address, people)
// Then it turns what came back into plain facts and problems with evidence.
// Real numbers come from these tools, never from a model guessing.
//
// No value imports, so the scripts in scripts/ can run this file directly.

import type { Finding } from "@/lib/types";

const API = "https://api.olostep.com";

// ---------- Olostep client (with a cache, so nothing is paid for twice) ----------

export type AuditCache = {
  get(key: string): Promise<unknown | null>;
  set(key: string, value: unknown): Promise<void>;
};

export type CreditLog = { step: string; url: string; credits: number; cached: boolean }[];

// Credit costs from docs.olostep.com (Dec 2026). Parsers are "1 to 5"; we count the top.
export const COST = { map: 1, scrape: 1, parser: 5, llmExtract: 10 } as const;

type ScrapeResult = {
  markdown: string | null;
  screenshot: string | null;
  json: unknown;
  links: string[];
  title: string | null;
  description: string | null;
  error: string | null; // the site didn't open (DNS, TLS, timeout...)
  errorReason?: string | null; // Olostep's short code, e.g. tls_error, dns_resolution_failed
};

// Olostep errors look like { title, detail, metadata: { reason } } (older ones { error: { message } }).
function errorText(json: OlostepJson, status: number): string {
  return json?.title ?? json?.error?.message ?? json?.message ?? `Olostep answered ${status}`;
}

// "Systems &amp; APIs" in a page title shows as "Systems & APIs" (7 Dec).
const unescapeHtml = (s: string | null | undefined) =>
  s ? s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&") : null;

function htmlTitle(html: unknown): string | null {
  if (typeof html !== "string") return null;
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? unescapeHtml(m[1].replace(/\s+/g, " ").trim()) || null : null;
}

function htmlDescription(html: unknown): string | null {
  if (typeof html !== "string") return null;
  const m = html.match(/<meta[^>]+name=["']description["'][^>]*>/i);
  const c = m?.[0].match(/content=["']([^"']*)["']/i);
  return c ? c[1].trim() || null : null;
}

export type OlostepOptions = {
  apiKey: string | null; // null = only use the cache
  cache: AuditCache;
  log: CreditLog;
  maxCredits: number; // stop spending on this site past this many credits
};

function spent(log: CreditLog) {
  return log.filter((l) => !l.cached).reduce((n, l) => n + l.credits, 0);
}

async function call(opts: OlostepOptions, step: string, url: string, credits: number, key: string, run: () => Promise<unknown>) {
  const hit = await opts.cache.get(key);
  if (hit !== null) {
    opts.log.push({ step, url, credits, cached: true });
    return hit;
  }
  if (!opts.apiKey) throw new NotCached(step, url);
  if (spent(opts.log) + credits > opts.maxCredits) throw new OverBudget(step, url);
  const value = await run();
  opts.log.push({ step, url, credits, cached: false });
  await opts.cache.set(key, value);
  return value;
}

export class NotCached extends Error {
  constructor(step: string, url: string) {
    super(`${step}: ${url} is not saved yet and no Olostep key is set`);
  }
}
export class OverBudget extends Error {
  constructor(step: string, url: string) {
    super(`${step}: skipped ${url}, it would go over this site's credit budget`);
  }
}

// Loose shape of Olostep's answers: we only read a few fields and check each one.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type OlostepJson = Record<string, any>;

// 6 Dec ("most of them it's error only"): Olostep saying "too many calls"
// (429) or a call that times out used to fail the whole business. Now a 429
// is tried again after a short wait (twice), and a step that still can't get
// an answer is skipped (OlostepBusy, not saved), so the rest of the check
// (Google's speed test, the other pages) goes on. One call waits at most a
// minute, so a business always finishes inside the server's time limit.
export class OlostepBusy extends Error {}
async function post(apiKey: string, path: string, body: unknown, timeoutMs = 60_000) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null);
    if (!res) throw new OlostepBusy(`Olostep didn't answer for ${path}`);
    if (res.status === 429 && attempt < 2) {
      await new Promise((r) => setTimeout(r, attempt ? 8000 : 3000));
      continue;
    }
    if (res.status === 429) throw new OlostepBusy("Olostep is busy (too many reads at once)");
    const json = (await res.json().catch(() => ({}))) as OlostepJson;
    return { status: res.status, json };
  }
}

// Account problems (bad key, no credits) are ours, not the site's,
// so they stop the run instead of being saved as "the site is broken".
function accountProblem(status: number) {
  return status === 401 || status === 402 || status === 429;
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

export function cacheKey(step: string, url: string) {
  return `${step}:${url.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "")}`;
}

export async function mapSite(opts: OlostepOptions, url: string): Promise<{ urls: string[]; error: string | null }> {
  return (await call(opts, "map", url, COST.map, cacheKey("map", url), async () => {
    // [Olostep] Maps API (POST /v1/maps, 1 credit). Lists every page address
    // on a business website, so the right pages (contact, about, services) get read.
    const { status, json } = await post(opts.apiKey!, "/v1/maps", { url, include_subdomain: false });
    // Out of credits or a key problem: skip the map (not saved); key pages are then picked from the home page's links.
    if (accountProblem(status)) throw new OlostepBusy(`Olostep account problem (${status}): ${errorText(json, status)}`);
    if (status >= 400) return { urls: [], error: errorText(json, status) };
    return { urls: (json.urls as string[]) ?? [], error: null };
  })) as { urls: string[]; error: string | null };
}

export async function scrape(
  opts: OlostepOptions,
  url: string,
  kind: { step: string; formats: string[]; parser?: string; llmSchema?: object; links?: boolean },
): Promise<ScrapeResult> {
  const credits = kind.llmSchema ? COST.llmExtract : kind.parser ? COST.parser : COST.scrape;
  return (await call(opts, kind.step, url, credits, cacheKey(kind.step, url), async () => {
    const body: Record<string, unknown> = { url_to_scrape: url, formats: kind.formats, wait_before_scraping: 1500 };
    if (kind.parser) body.parser = { id: kind.parser };
    if (kind.llmSchema) body.llm_extract = { schema: kind.llmSchema };
    if (kind.links) body.links_on_page = { absolute_links: true };
    // A plain page read (no parser, no structured read) can fall back to Jina.
    const plain = !kind.parser && !kind.llmSchema;
    const backup = async (why: string): Promise<ScrapeResult> => {
      const page = plain ? await jinaRead(url, "markdown") : null;
      if (!page) throw new OlostepBusy(why);
      const links = [...page.text.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
      return { markdown: page.text, screenshot: null, json: null, links: [...new Set(links)], title: unescapeHtml(page.title), description: null, error: null, errorReason: null };
    };
    // [Olostep] Scrapes API, the workhorse of the site audit. One call shape
    // covers: plain page reads (markdown/html + links_on_page), ready-made
    // parsers (@olostep/extract-emails, @olostep/extract-socials) and
    // structured reads (llm_extract with a JSON schema).
    const answer = await post(opts.apiKey!, "/v1/scrapes", body).catch((e) => (e instanceof OlostepBusy ? e : Promise.reject(e)));
    if (answer instanceof OlostepBusy) return backup(answer.message);
    const { status, json } = answer;
    if (accountProblem(status) || status >= 500) {
      if (plain) return backup(`Olostep account problem (${status}): ${errorText(json, status)}`);
      throw new Error(`Olostep account problem (${status}): ${errorText(json, status)}`);
    }
    const r = json?.result ?? {};
    let parsed: unknown = null;
    try {
      parsed = typeof r.json_content === "string" ? JSON.parse(r.json_content) : (r.json_content ?? null);
    } catch {
      parsed = r.json_content;
    }
    const meta = r.page_metadata ?? {};
    return {
      markdown: r.markdown_content ?? null,
      screenshot: r.screenshot_hosted_url ?? null,
      json: parsed,
      links: Array.isArray(r.links_on_page) ? r.links_on_page.map((l: string | { url?: string }) => (typeof l === "string" ? l : l?.url)).filter(Boolean) : [],
      title: unescapeHtml(meta.title) || htmlTitle(r.html_content) || null,
      description: htmlDescription(r.html_content),
      error: status >= 400 ? errorText(json, status) : null,
      errorReason: status >= 400 ? (json?.metadata?.reason ?? json?.code ?? null) : null,
    } satisfies ScrapeResult;
  })) as ScrapeResult;
}

// ---------- Facts from the pages ----------

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export function emailsIn(text: string): string[] {
  const found = (text.match(EMAIL) ?? []).map((e) => e.toLowerCase().replace(/\.$/, ""));
  return [...new Set(found)].filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/.test(e) && !/example\.|sentry|wixpress|domain\.com|godaddy|atom\.com/.test(e));
}

const SOCIAL = /https?:\/\/(?:www\.)?(?:instagram\.com|facebook\.com|fb\.com|wa\.me|api\.whatsapp\.com|linkedin\.com|youtube\.com|x\.com|twitter\.com)\/[^\s)"'\]]+/gi;

export function socialsIn(text: string): string[] {
  return [...new Set((text.match(SOCIAL) ?? []).map((s) => s.replace(/[.,]$/, "")))];
}

// Every string inside a parser's answer, whatever shape it has.
function strings(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === "object") return Object.values(v).flatMap(strings);
  return [];
}

const PARKED = /domains? (?:name )?(?:is )?for sale|buy this domain|this domain is parked|domain may be for sale|parkedpages|parkweb|sedoparking|domain marketplace/i;

// Which pages are worth reading, by their address.
const KEY_PAGES: [string, RegExp][] = [
  ["contact", /contact|reach-us|get-in-touch/i],
  ["about", /about|our-story|who-we-are|team|doctors?/i],
  ["services", /services|treatments?|specialit|departments?|what-we-do/i],
  ["booking", /appointment|book|enquir|inquir/i],
];

export function pickKeyPages(home: string, urls: string[], max = 3): { kind: string; url: string }[] {
  const host = new URL(home).hostname.replace(/^www\./, "");
  const same = urls.filter((u) => {
    try {
      const p = new URL(u);
      return p.hostname.replace(/^www\./, "") === host && !/\.(pdf|jpe?g|png|gif|webp|svg|css|js|xml|zip)$/i.test(p.pathname);
    } catch {
      return false;
    }
  });
  const out: { kind: string; url: string }[] = [];
  for (const [kind, re] of KEY_PAGES) {
    // Shortest matching address first: /contact beats /blog/how-to-contact-us.
    const hit = same.filter((u) => re.test(new URL(u).pathname)).sort((a, b) => a.length - b.length)[0];
    if (hit && !out.some((o) => o.url === hit)) out.push({ kind, url: hit });
    if (out.length >= max) break;
  }
  return out;
}

// ---------- Their real content, for the preview page ----------

export const PROFILE_SCHEMA = {
  type: "object",
  properties: {
    business_name: { type: "string" },
    tagline: { type: "string" },
    services: { type: "array", items: { type: "string" } },
    people: { type: "array", items: { type: "object", properties: { name: { type: "string" }, role: { type: "string" } } } },
    opening_hours: { type: "string" },
    address: { type: "string" },
    phone: { type: "string" },
    email: { type: "string" },
    how_to_book: { type: "string" },
    logo_url: { type: "string" },
    photo_urls: { type: "array", items: { type: "string" } },
  },
};

export type Profile = {
  business_name?: string;
  tagline?: string;
  services?: string[];
  people?: { name?: string; role?: string }[];
  opening_hours?: string;
  address?: string;
  phone?: string;
  email?: string;
  how_to_book?: string;
  logo_url?: string;
  photo_urls?: string[];
};

// ---------- The audit ----------

// What the audit just did, for the live "agent at work" screen.
export type AuditStep = "map" | "home" | "pages" | "contacts" | "links" | "content";
export type AuditEvent = { step: AuditStep; label: string; detail?: string; ok: boolean; value?: number };

export type LinkCheck = { url: string; status: number | null };

export type SiteAudit = {
  url: string;
  checkedAt: string;
  opens: boolean;
  openError: string | null;
  parked: boolean;
  https: boolean;
  tlsBroken: boolean; // the HTTPS certificate is wrong, so browsers warn people away
  pagesOnSite: number; // from the map
  pagesRead: { kind: string; url: string; ok: boolean }[];
  screenshot: string | null; // the home page as Olostep saw it
  title: string | null;
  description: string | null;
  homeLinks: number; // links on the home page to the site's own pages
  brokenLinks: LinkCheck[];
  emails: string[];
  socials: string[];
  hasPhone: boolean;
  hasWhatsApp: boolean;
  hasBooking: boolean;
  hasContactPage: boolean;
  copyrightYear: number | null;
  profile: Profile | null;
  pageText: string; // the start of the pages read, for the "right kind of business" check and the email
  findings: Finding[];
  credits: CreditLog;
  skipped: string[]; // steps left out (budget, no key)
};

// Optional: checks if each link still opens. Passed in so the script and the
// server can decide how (a plain HEAD request is free and needs no Olostep credit).
export type LinkChecker = (urls: string[]) => Promise<LinkCheck[]>;

export async function auditSite(
  input: string,
  opts: OlostepOptions & { checkLinks?: LinkChecker; withProfile?: boolean; now?: Date; onStep?: (e: AuditEvent) => void },
): Promise<SiteAudit> {
  const url = /^https?:\/\//.test(input) ? input : `https://${input}`;
  const skipped: string[] = [];
  const soft = async <T>(p: Promise<T>): Promise<T | null> => {
    try {
      return await p;
    } catch (e) {
      if (e instanceof NotCached || e instanceof OverBudget || e instanceof OlostepBusy) {
        skipped.push(e.message);
        return null;
      }
      throw e;
    }
  };

  // 1 + 2: map the site and read the home page at the same time.
  const [map, home] = await Promise.all([
    // [Olostep] Steps 1 and 2 run side by side: map the site + read the home page.
    soft(mapSite(opts, url)),
    soft(scrape(opts, url, { step: "home", formats: ["markdown", "html"], links: true })),
  ]);
  // A broken HTTPS certificate: browsers show a scary warning. Try a plain read so the rest of the audit can go on.
  let tlsBroken = false;
  let homeRead = home;
  if (home?.errorReason === "tls_error") {
    tlsBroken = true;
    const plain = await soft(scrape(opts, url, { step: "home-plain", formats: ["markdown"] }));
    if (plain && !plain.error) homeRead = plain;
  }
  const homeMd = homeRead?.markdown ?? "";
  const parked = PARKED.test(homeMd);
  const opens = !!homeRead && !homeRead.error && homeMd.length > 0;

  const audit: SiteAudit = {
    url,
    checkedAt: (opts.now ?? new Date()).toISOString(),
    opens,
    openError: homeRead?.error ?? (homeRead ? null : "Not read"),
    tlsBroken,
    parked,
    https: url.startsWith("https://"),
    pagesOnSite: map?.urls.length ?? 0,
    pagesRead: [{ kind: "home", url, ok: opens }],
    screenshot: homeRead?.screenshot ?? null,
    title: homeRead?.title ?? null,
    description: homeRead?.description ?? null,
    homeLinks: 0,
    brokenLinks: [],
    emails: [],
    socials: [],
    hasPhone: false,
    hasWhatsApp: false,
    hasBooking: false,
    hasContactPage: false,
    copyrightYear: null,
    profile: null,
    pageText: homeMd.slice(0, 6000),
    findings: [],
    credits: opts.log,
    skipped,
  };
  const emit = (e: AuditEvent) => opts.onStep?.(e);
  const n = (x: number) => x.toLocaleString("en-IN");
  emit(map && !map.error ? { step: "map", label: `Mapped ${n(audit.pagesOnSite)} page${audit.pagesOnSite === 1 ? "" : "s"}`, ok: true, value: audit.pagesOnSite } : { step: "map", label: "Couldn't map the site", ok: false });
  emit(
    parked
      ? { step: "home", label: "Home page is a “domain for sale” notice", ok: false }
      : opens
        ? { step: "home", label: tlsBroken ? "Read the home page, but its certificate is wrong" : "Read the home page", detail: audit.title ?? undefined, ok: !tlsBroken }
        : { step: "home", label: tlsBroken ? "Blocked by a certificate error" : "The site didn't open", detail: audit.openError ?? undefined, ok: false },
  );
  if (!opens || parked) {
    audit.findings = findingsFor(audit, opts.now);
    return audit;
  }

  // 3: key pages, found by address in the map (or, failing that, the home page's links).
  const host = new URL(url).hostname.replace(/^www\./, "");
  const internal = [...new Set(homeRead!.links.filter((l) => {
    try {
      return new URL(l).hostname.replace(/^www\./, "") === host;
    } catch {
      return false;
    }
  }).map((l) => l.split("#")[0]))].filter((l) => l && l.replace(/\/$/, "") !== url.replace(/\/$/, ""));
  audit.homeLinks = internal.length;
  const keys = pickKeyPages(url, [...(map?.urls ?? []), ...internal]);
  audit.hasContactPage = keys.some((k) => k.kind === "contact");
  // [Olostep] Step 3: read the key pages (contact, about, services, booking).
  const pages = await Promise.all(keys.map((k) => soft(scrape(opts, k.url, { step: `page`, formats: ["markdown"] }))));
  keys.forEach((k, i) => audit.pagesRead.push({ ...k, ok: !!pages[i]?.markdown }));
  const allMd = [homeMd, ...pages.map((p) => p?.markdown ?? "")].join("\n\n");
  if (keys.length) emit({ step: "pages", label: `Read ${keys.length} more page${keys.length === 1 ? "" : "s"}`, detail: keys.map((k) => k.kind).join(", "), ok: true });
  else emit({ step: "pages", label: "No contact, about or services page found", ok: false });

  // 4: contacts. Olostep's ready-made extractors on the home and contact pages,
  // plus anything plainly written in the text we already have (free).
  const contactUrl = keys.find((k) => k.kind === "contact")?.url;
  const [emailsP, socialsP] = await Promise.all([
    // [Olostep] Step 4: parsers pull the business's emails and social links.
    soft(scrape(opts, contactUrl ?? url, { step: "emails", formats: ["json"], parser: "@olostep/extract-emails" })),
    soft(scrape(opts, url, { step: "socials", formats: ["json"], parser: "@olostep/extract-socials" })),
  ]);
  audit.emails = emailsIn([allMd, ...strings(emailsP?.json)].join("\n"));
  audit.socials = socialsIn([allMd, ...strings(socialsP?.json)].join("\n"));

  // Plain facts from the text.
  audit.hasPhone = /tel:|(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}|\b0\d{2,4}[\s-]?\d{6,8}\b/.test(allMd);
  audit.hasWhatsApp = /wa\.me|whatsapp/i.test(allMd) || audit.socials.some((s) => /wa\.me|whatsapp/.test(s));
  audit.hasBooking = /book (?:an )?appointment|request (?:an )?appointment|book now|book online|enquire now|enquiry form|contact form|send (?:us )?(?:a )?message|submit/i.test(allMd);
  const years = [...allMd.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?((?:19|20)\d{2})/gi)].map((m) => Number(m[1]));
  audit.copyrightYear = years.length ? Math.max(...years) : null;
  emit({
    step: "contacts",
    label: audit.emails.length ? `Found ${audit.emails.length === 1 ? "an email" : `${audit.emails.length} emails`}${audit.socials.length ? ` and ${audit.socials.length} social link${audit.socials.length === 1 ? "" : "s"}` : ""}` : audit.socials.length ? `No email, ${audit.socials.length} social link${audit.socials.length === 1 ? "" : "s"}` : "No email or social links",
    detail: audit.emails[0],
    ok: audit.emails.length > 0,
    value: audit.emails.length,
  });

  // Do the links on the home page still open? (Free check, not Olostep.)
  if (opts.checkLinks && internal.length) {
    const results = await opts.checkLinks(internal.slice(0, 25));
    audit.brokenLinks = results.filter((r) => r.status !== null && r.status >= 400);
    const tried = results.filter((r) => r.status !== null).length;
    if (tried) emit({ step: "links", label: audit.brokenLinks.length ? `${audit.brokenLinks.length} of ${tried} links are broken` : `All ${tried} links open`, ok: !audit.brokenLinks.length });
  }

  // 5: their real content, for a preview built from their own material.
  if (opts.withProfile !== false) {
    const about = keys.find((k) => k.kind === "about")?.url;
    // [Olostep] Step 5: llm_extract returns a structured profile (services,
    // hours, address, people) that the email draft can mention.
    const prof = await soft(scrape(opts, about ?? url, { step: "profile", formats: ["json"], llmSchema: PROFILE_SCHEMA }));
    audit.profile = (prof?.json as Profile) ?? null;
    const sv = audit.profile?.services?.length ?? 0;
    if (audit.profile) emit({ step: "content", label: sv ? `Pulled ${sv} service${sv === 1 ? "" : "s"} and their details` : "Pulled their details", detail: audit.profile.business_name, ok: true });
  }

  audit.findings = findingsFor(audit, opts.now);
  return audit;
}

// ---------- Problems with evidence ----------

export function findingsFor(a: SiteAudit, now = new Date()): Finding[] {
  const src = "Website read (Olostep)";
  if (a.parked) return [{ problem: "Your website address shows a “domain for sale” page", evidence: `${a.url} opens a parked page instead of your site`, source: src, hard: true }];
  if (!a.opens) {
    if (a.openError === "Not read") return [];
    // A wrong certificate isn't a dead site: people see a warning page first and most turn back.
    if (a.tlsBroken)
      return [{ problem: "Security warning in browsers", evidence: `${a.url} has an HTTPS certificate that doesn't match its address, so Chrome shows a “Your connection is not private” warning before the site`, source: src, hard: true }];
    return [{ problem: "Your website doesn't open", evidence: `${a.url} did not load when Olostep tried it (${a.openError})`, source: src, hard: true }];
  }
  const out: Finding[] = [];
  if (a.brokenLinks.length)
    out.push({
      problem: "Broken links",
      evidence: `${a.brokenLinks.length} of the ${Math.min(a.homeLinks, 25)} links on your home page lead to an error page`,
      source: "Links found by Olostep, each opened once",
      hard: true,
    });
  if (!a.hasPhone && !a.hasWhatsApp && !a.hasBooking && a.emails.length === 0)
    out.push({ problem: "Hard to contact", evidence: `No phone number, WhatsApp, booking form or email on the ${a.pagesRead.filter((p) => p.ok).length} pages read`, source: src, hard: true });
  if (a.tlsBroken)
    out.push({ problem: "Security warning in browsers", evidence: "The site's HTTPS certificate doesn't match its address, so Chrome warns visitors before opening it", source: src, hard: true });
  else if (!a.https) out.push({ problem: "Not secure", evidence: "The site opens without HTTPS, so browsers mark it “Not secure”", source: "Website check", hard: true });
  if (a.copyrightYear && now.getFullYear() - a.copyrightYear >= 2)
    out.push({ problem: "The site looks out of date", evidence: `The footer still says © ${a.copyrightYear}`, source: src, hard: true });
  if (!a.title) out.push({ problem: "No page title", evidence: "The home page has no title, so Google shows a blank or messy result", source: src, hard: true });
  if (!a.description) out.push({ problem: "No Google description", evidence: "The home page has no description for search results", source: src, hard: false });
  if (!a.hasWhatsApp && (a.hasPhone || a.hasBooking))
    out.push({ problem: "No WhatsApp button", evidence: "No WhatsApp link on the pages read, but people can call or book", source: src, hard: false });
  if (a.pagesOnSite > 0 && a.pagesOnSite <= 2)
    out.push({ problem: "Very small site", evidence: `Olostep found only ${a.pagesOnSite} page${a.pagesOnSite === 1 ? "" : "s"} on the whole site`, source: "Site map (Olostep)", hard: false });
  return [...out.filter((f) => f.hard), ...out.filter((f) => !f.hard)];
}
