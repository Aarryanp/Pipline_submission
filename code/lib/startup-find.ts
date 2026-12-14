import { readCache, urlKey, writeCache } from "@/lib/agent/cache";
import { olostepLive } from "@/lib/agent/settings";
import { siteDomain } from "@/lib/business-filter";
import {
  parseStartupIndiaList,
  parseStartupIndiaProfile,
  parseYcCompany,
  parseYcList,
  startupFacts,
  startupIndiaUrl,
  tidyStartupName,
  ycCity,
  YC_INDIA_URL,
  type ListedStartup,
} from "@/lib/startup-lists";

// Find businesses > Startups (7 Dec): startups from all of India (not one
// city: Aarryan's call) from Startup India and Y Combinator's directory, each with its own website, so
// the usual site check can find an email. Credits (Olostep, 1 a page):
// - Startup India: 1 search page a run (9 startups; the next run reads the
//   next page), plus 1 for each new startup's own page (cached for good).
// - YC: the India list once a week (1 credit, shared by everyone). Company
//   pages are complete without a browser, so a plain request reads them free.

export type FoundStartup = { name: string; website: string; city: string | null; size: string | null; sourceId: string; facts: string };

const WEEK = 7 * 24 * 3600 * 1000;
const MAX_PROFILES = 8; // new Startup India pages read in one run

// Open a page drawn by JavaScript: Olostep in a browser, waiting a moment;
// Jina Reader when Olostep is busy or out of credits. "" if neither works.
async function renderedHtml(url: string, waitMs: number): Promise<string> {
  const key = process.env.OLOSTEP_API_KEY;
  if (key && olostepLive()) {
    // [Olostep] Scrapes API with wait_before_scraping. Opens the Startup India
    // list and profiles and Y Combinator's company list (JavaScript pages) so
    // Find businesses can reach startups across India.
    const res = await fetch("https://api.olostep.com/v1/scrapes", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url_to_scrape: url, formats: ["html"], wait_before_scraping: waitMs }),
      signal: AbortSignal.timeout(90_000),
    }).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as { result?: { html_content?: string } }) : {};
    if (res?.ok && json.result?.html_content) return json.result.html_content;
  }
  const jina = process.env.JINA_API_KEY?.trim();
  const res = await fetch(`https://r.jina.ai/${url}`, {
    headers: { Accept: "application/json", "X-Return-Format": "html", "X-Timeout": String(Math.ceil(waitMs / 1000) + 15), ...(jina ? { Authorization: `Bearer ${jina}` } : {}) },
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (!res?.ok) return "";
  const body = (await res.json().catch(() => null)) as { data?: { html?: string; content?: string } } | null;
  return String(body?.data?.html ?? body?.data?.content ?? "");
}

const canRead = () => olostepLive() && Boolean(process.env.OLOSTEP_API_KEY);

// Websites that aren't the startup's own (a Linktree, a store page...).
const NOT_OWN_SITE = /(^|\.)(linkedin|facebook|instagram|twitter|x|youtube|linktr|wa|whatsapp|google|play\.google|apps\.apple|medium|notion|wix|blogspot|wordpress|github)\.(com|ee|me|site|io|so)$/i;

async function startupIndia(want: number, known: Set<string>, step: (t: string) => void): Promise<FoundStartup[]> {
  const pageKey = "startups:si_next:india";
  const next = (await readCache<{ page: number }>(pageKey))?.data.page ?? 0;
  const found: FoundStartup[] = [];
  let profilesRead = 0;
  // Saved pages first (free), then at most one new search page.
  for (let page = 0; page <= next && found.length < want; page++) {
    const listKey = `startups:si_list:india:${page}`;
    let list = (await readCache<{ items: ListedStartup[] }>(listKey))?.data.items ?? null;
    if (!list) {
      if (page < next || !canRead()) continue;
      step("Reading Startup India's list of startups");
      list = parseStartupIndiaList(await renderedHtml(startupIndiaUrl(page), 4000));
      if (!list.length) break;
      await writeCache(listKey, "olostep", true, { items: list });
      await writeCache(pageKey, "olostep", true, { page: page + 1 });
    }
    for (const s of list) {
      if (found.length >= want) break;
      const profKey = `startups:si_profile:${s.id}`;
      let prof = (await readCache<ReturnType<typeof parseStartupIndiaProfile>>(profKey))?.data ?? null;
      if (!prof) {
        if (!canRead() || profilesRead >= MAX_PROFILES) continue;
        step(`Opening ${tidyStartupName(s.name)}'s Startup India page`);
        profilesRead++;
        prof = parseStartupIndiaProfile(await renderedHtml(s.profileUrl, 3500));
        await writeCache(profKey, "olostep", true, prof);
      }
      const domain = prof.website ? siteDomain(prof.website) : null;
      if (!prof.website || !domain || NOT_OWN_SITE.test(domain) || known.has(urlKey(prof.website).split("/")[0])) continue;
      known.add(urlKey(prof.website).split("/")[0]);
      found.push({
        name: tidyStartupName(s.name),
        website: prof.website,
        city: s.city,
        size: s.stage,
        sourceId: `startupindia:${s.id}`,
        facts: [startupFacts({ source: "startupindia", stage: s.stage, industry: s.industry, sector: prof.sector, years: prof.years }), prof.about ?? ""].filter(Boolean).join("\n"),
      });
    }
  }
  return found;
}

async function yc(want: number, known: Set<string>, step: (t: string) => void): Promise<FoundStartup[]> {
  const listKey = "startups:yc_list:india";
  const saved = await readCache<{ items: ListedStartup[]; at: string }>(listKey);
  let list = saved?.data.items ?? [];
  if ((!saved || Date.now() - Date.parse(saved.data.at) > WEEK) && canRead()) {
    step("Reading Y Combinator's list of Indian startups");
    const fresh = parseYcList(await renderedHtml(YC_INDIA_URL, 4000));
    if (fresh.length) {
      list = fresh;
      await writeCache(listKey, "olostep", true, { items: fresh, at: new Date().toISOString() });
    }
  }
  const found: FoundStartup[] = [];
  for (const s of list) {
    if (found.length >= want) break;
    const key = `startups:yc_company:${s.id}`;
    let c = (await readCache<ReturnType<typeof parseYcCompany>>(key))?.data ?? null;
    if (!c) {
      const html = await fetch(s.profileUrl, { signal: AbortSignal.timeout(15_000) })
        .then((r) => (r.ok ? r.text() : ""))
        .catch(() => "");
      c = parseYcCompany(html);
      if (!c.website) continue; // try again another time
      await writeCache(key, "olostep", true, c);
    }
    // Big names (Groww, Razorpay) have hiring teams and job pages: leave them out.
    if (!c.website || (c.teamSize ?? 0) > 200 || known.has(urlKey(c.website).split("/")[0])) continue;
    known.add(urlKey(c.website).split("/")[0]);
    found.push({
      name: s.name,
      website: c.website,
      city: ycCity(c.location ?? s.city),
      size: c.teamSize ? `${c.teamSize} people` : null,
      sourceId: `yc:${s.id}`,
      facts: [startupFacts({ source: "yc", stage: s.stage, industry: s.industry, teamSize: c.teamSize }), c.about ?? s.about ?? "", c.founders.length ? `Founders: ${c.founders.join(", ")}` : ""].filter(Boolean).join("\n"),
    });
  }
  return found;
}

export async function findStartups(opts: { known: Set<string>; want: number; onStep?: (t: string) => void }): Promise<{ startups: FoundStartup[]; note: string }> {
  const step = opts.onStep ?? (() => {});
  const known = new Set(opts.known);
  const fromYc = await yc(Math.min(3, opts.want), known, step).catch(() => [] as FoundStartup[]);
  const fromSi = await startupIndia(opts.want - fromYc.length, known, step).catch(() => [] as FoundStartup[]);
  const startups = [...fromYc, ...fromSi];
  await Promise.all(startups.map((s) => writeCache(`startups:facts:${s.sourceId}`, "agent", true, { facts: s.facts }).catch(() => {})));
  const note = startups.length ? "" : canRead() ? " No new startups with a website this time; the next run reads the next page." : " Reading new startup lists is switched off (OLOSTEP_LIVE), so only saved ones were used.";
  return { startups, note };
}

// What we know about a startup we found (saved when it was added), for the
// lead and the email.
export async function startupFactsFor(sourceId: string | null): Promise<string | null> {
  if (!sourceId) return null;
  return (await readCache<{ facts: string }>(`startups:facts:${sourceId}`))?.data.facts ?? null;
}
