import { readCacheMany, writeCache } from "@/lib/agent/cache";
import { olostepLive } from "@/lib/agent/settings";
import { vetSites } from "@/lib/agent/vet";
import { aboutGroup, groupOf, searchesFor } from "@/lib/business-types";
import { looksLikeListing, nameFromTitle, notABusinessSite, siteDomain } from "@/lib/business-filter";
import { placeFor, savedMaps, searchMaps, type MapsPlace } from "@/lib/maps-find";
import { whyNotAClient } from "@/lib/maps-parse";

// Step 1 with Olostep: find local businesses with their own website, using
// Olostep Search ("physiotherapy clinics in Nagpur official website").
// 15 credits per web search; each answer is saved, so the same search never
// costs twice. A broad kind (Health) searches its smaller kinds one by one:
// saved answers first (free), then at most `maxNew` new web searches a run.
// What comes back is cleaned in two steps (6 Dec, "why MakeMyTrip for a
// cafe?"): free rules drop listings, apps, news and government sites
// (lib/business-filter.ts), then Gemini keeps only real local businesses of
// that kind and gives their real names (lib/agent/vet.ts).

export type FoundBusiness = { name: string; website: string; kind: string };
type Link = { url: string; title?: string; description?: string; name?: string };

// Google Maps listings that pass the Clients rules (a rating, 10+ reviews,
// own website, phone), in the same shape as search results.
const mapsLinks = (places: MapsPlace[]): Link[] =>
  places
    .filter((p) => !whyNotAClient(p))
    .map((p) => ({ url: p.website!, title: p.name, name: p.name, description: [p.category, p.address].filter(Boolean).join(" · ") }));

const queryFor = (kind: string, city: string) => `${kind} in ${city} official website`;
const keyFor = (kind: string, city: string) => `olostep_search:${queryFor(kind, city).toLowerCase()}`;

async function webSearch(kind: string, city: string): Promise<{ links: Link[] } | { error: string }> {
  // [Olostep] Searches API (POST /v1/searches). Live web search for local
  // businesses that have their own website ("cafes in Nagpur official website").
  // This is the second way Find businesses gets leads, after the Maps parser.
  const res = await fetch("https://api.olostep.com/v1/searches", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OLOSTEP_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: queryFor(kind, city), limit: 25 }),
    signal: AbortSignal.timeout(45_000),
  }).catch(() => null);
  if (!res) return { error: "Olostep search took too long" };
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { error: `Olostep search failed (${json?.title ?? res.status})` };
  const links = ((json?.result?.links ?? []) as Link[]).map((l) => ({ url: l.url, title: l.title, description: l.description }));
  await writeCache(keyFor(kind, city), "olostep", true, { links });
  return { links };
}

export async function findWithOlostep(
  sector: string,
  city: string,
  opts: { known: Set<string>; want: number; maxNew?: number; onStep?: (text: string) => void },
): Promise<{ businesses: FoundBusiness[]; note: string }> {
  const kinds = searchesFor(sector);
  const group = groupOf(sector);
  const about = group ? aboutGroup(group) : `${sector.toLowerCase()} business`;
  const step = opts.onStep ?? (() => {});
  const seen = new Set(opts.known);
  const businesses: FoundBusiness[] = [];
  let dropped = 0;
  let failedRules = 0;
  let unchecked = 0;

  // Search results for one kind -> the real local businesses among them.
  const take = async (kind: string, links: Link[], fromMaps = false) => {
    const fresh: { website: string; name: string; title: string; snippet?: string; kind: string }[] = [];
    for (const l of links) {
      const domain = l.url ? siteDomain(l.url) : null;
      if (!domain || seen.has(domain)) continue;
      seen.add(domain);
      if (notABusinessSite(l.url) || looksLikeListing(l.title ?? "", l.url)) {
        dropped++;
        continue;
      }
      const website = `https://${new URL(l.url).hostname}`;
      fresh.push({ website, name: l.name ?? nameFromTitle(l.title ?? "", domain, city), title: l.title ?? "", snippet: l.description, kind });
    }
    if (fresh.length) step(`Keeping only real local businesses (AI check of ${fresh.length})`);
    const verdicts = await vetSites(group ?? sector, city, about, fresh);
    const kept = fresh.filter((f) => {
      const v = verdicts.get(f.website);
      if (v && !v.keep) dropped++;
      return !(v && !v.keep);
    });
    // Web search finds have no Maps data: look each one up on Google Maps
    // and apply the same rules (needs GOOGLE_PLACES_API_KEY; saved per site).
    if (!fromMaps && kept.length) step(`Checking ${kept.length} websites on Google Maps (rating, reviews, phone)`);
    const checks = fromMaps ? kept.map(() => null) : await Promise.all(kept.map((f) => placeFor(verdicts.get(f.website)?.name ?? f.name, city, f.website).catch(() => null)));
    kept.forEach((f, i) => {
      const c = checks[i];
      if (c && (!c.found || whyNotAClient({ ...c.place, website: c.place.website ?? f.website }))) {
        failedRules++;
        return;
      }
      if (!fromMaps && !c) unchecked++;
      businesses.push({ name: verdicts.get(f.website)?.name ?? f.name, website: f.website, kind: f.kind });
    });
  };

  // 1. Every saved search for these kinds (free).
  const saved = await readCacheMany<{ links: Link[] }>(kinds.map((k) => keyFor(k, city)));
  for (const k of kinds) {
    const hit = saved.get(keyFor(k, city));
    if (hit?.ok) await take(k, hit.data.links ?? []);
  }

  // 1b. Every saved Google Maps search for these kinds (free).
  const maps = await savedMaps(kinds, city).catch(() => new Map<string, { places: MapsPlace[] }>());
  for (const k of kinds) {
    const hit = maps.get(k);
    if (hit) {
      failedRules += hit.places.filter((p) => whyNotAClient(p)).length;
      await take(k, mapsLinks(hit.places), true);
    }
  }

  // 2. Not enough? First one new Google Maps search (real local shops with
  // their own site), then new web searches for kinds not searched yet.
  const notes: string[] = [];
  if (businesses.length < opts.want) {
    if (!olostepLive() || !process.env.OLOSTEP_API_KEY) notes.push("Searching the web with Olostep is switched off (OLOSTEP_LIVE).");
    else {
      const next = kinds.find((k) => !maps.has(k));
      if (next) {
        const before = businesses.length;
        step(`Searching Google Maps for ${next.toLowerCase()} in ${city} (Olostep)`);
        const m = await searchMaps(next, city);
        if (m.error) notes.push(`Google Maps: ${m.error}.`);
        else {
          failedRules += m.places.filter((p) => whyNotAClient(p)).length;
          await take(next, mapsLinks(m.places), true);
          notes.push(`Google Maps (${m.via === "olostep" ? "read by Olostep" : "Google Places"}) gave ${businesses.length - before} new ${next.toLowerCase()} in ${city}.`);
        }
      }

      let budget = opts.maxNew ?? 1;
      for (const k of kinds) {
        if (budget <= 0 || businesses.length >= opts.want) break;
        if (saved.has(keyFor(k, city))) continue;
        budget--;
        step(`Searching the web for ${k.toLowerCase()} in ${city} (Olostep)`);
        const r = await webSearch(k, city);
        if ("error" in r) notes.push(`${r.error}.`);
        else {
          await take(k, r.links);
          notes.push(`Searched the web for ${k.toLowerCase()} in ${city}.`);
        }
      }
      if (kinds.every((k) => saved.has(keyFor(k, city)))) notes.push(`Every kind of ${sector.toLowerCase()} in ${city} has been searched already, so only saved results were used.`);
    }
  }
  if (failedRules) notes.push(`Skipped ${failedRules} on Google Maps without a rating, 10+ reviews, their own website or a phone number.`);
  if (unchecked) notes.push(`${unchecked} from the web search couldn't be checked on Google Maps (GOOGLE_PLACES_API_KEY), so they were kept.`);
  if (dropped) notes.push(`Left out ${dropped} that weren't a local business's own website (listings, apps, news, big chains or off-topic).`);
  return { businesses, note: notes.length ? ` ${notes.join(" ")}` : "" };
}
