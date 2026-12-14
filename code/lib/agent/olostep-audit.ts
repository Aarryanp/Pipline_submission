import { readCache, urlKey, writeCache } from "@/lib/agent/cache";
import { olostepLive } from "@/lib/agent/settings";
import { auditSite, type AuditEvent, type LinkCheck, type SiteAudit } from "@/lib/site-audit";

// The Olostep site audit (lib/site-audit.ts) wired to the server: every Olostep
// answer is saved in the fetch_cache table, new Olostep calls only happen when
// OLOSTEP_LIVE=on, and each site may spend at most OLOSTEP_BUDGET credits (default 40).

const cache = {
  async get(key: string) {
    const hit = await readCache<unknown>(`olo:${key}`);
    return hit ? hit.data : null;
  },
  async set(key: string, value: unknown) {
    await writeCache(`olo:${key}`, "olostep", true, value);
  },
};

// Do the links on the home page still open? A plain request each: free, no Olostep credit.
async function checkLinks(urls: string[]): Promise<LinkCheck[]> {
  return Promise.all(
    urls.map(async (url) => {
      try {
        let res = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(8_000) });
        if (res.status === 405 || res.status === 403) res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(8_000) });
        return { url, status: res.status };
      } catch {
        return { url, status: null }; // couldn't tell: not counted as broken
      }
    }),
  );
}

export async function auditWebsite(website: string, onStep?: (e: AuditEvent) => void): Promise<SiteAudit> {
  const apiKey = olostepLive() ? (process.env.OLOSTEP_API_KEY ?? null) : null;
  const audit = await auditSite(website, {
    apiKey,
    cache,
    log: [],
    maxCredits: Number(process.env.OLOSTEP_BUDGET) || 40,
    checkLinks,
    onStep,
  });
  // Keep the whole audit (pages read, contacts, their content) for the lead and company pages.
  await writeCache(`audit:${urlKey(website)}`, "olostep", true, audit);
  return audit;
}

export async function savedAudit(website: string): Promise<SiteAudit | null> {
  const hit = await readCache<SiteAudit>(`audit:${urlKey(website)}`);
  return hit ? hit.data : null;
}

// Everything saved about one website, for the pitch review screen:
// Olostep's audit and Google's phone screenshot.
export async function siteRead(website: string): Promise<{ audit: SiteAudit | null; screenshot: string | null }> {
  const [audit, speed] = await Promise.all([savedAudit(website), readCache<{ screenshot?: string | null }>(`pagespeed:${urlKey(website)}`)]);
  return { audit, screenshot: speed?.ok ? (speed.data.screenshot ?? null) : null };
}
