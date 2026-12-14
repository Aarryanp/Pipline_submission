import { readCache, readCacheMany, urlKey, writeCache } from "@/lib/agent/cache";

// Google Maps listings as a way to find local businesses (6 Dec). A Maps
// search like "cafes in Nagpur" lists real shops, clinics and studios with
// their website, phone and category, which is a better start than a web
// search (no "top 10" pages or travel apps).
// 1. Olostep opens the Maps search and its Google Maps parser turns it into
//    data (the Olostep way, for the Olostep prize).
// 2. If that gives nothing and GOOGLE_PLACES_API_KEY is set, Google's own
//    Places search is asked instead.
// Every answer is saved, so the same search is never paid for twice. Each
// business's phone, address and category are saved too (maps_place:<site>).

import { mapsKey, mapsQuery, mapsUrl, parseMapsJson, type MapsAnswer, type MapsPlace } from "./maps-parse";
export type { MapsAnswer, MapsPlace };

async function viaOlostep(kind: string, city: string): Promise<{ places: MapsPlace[] } | { error: string }> {
  if (!process.env.OLOSTEP_API_KEY) return { error: "no Olostep key" };
  // [Olostep] Scrapes API + the @olostep/google-maps parser. Olostep opens a
  // Google Maps search in a real browser and its parser returns structured
  // places (name, website, phone, rating, reviews). This is the FIRST and main
  // way Find businesses gets leads; Google Places is only a fallback.
  const res = await fetch("https://api.olostep.com/v1/scrapes", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OLOSTEP_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url_to_scrape: mapsUrl(kind, city), formats: ["json"], parser: { id: "@olostep/google-maps" }, wait_before_scraping: 4000, country: "IN" }),
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (!res) return { error: "Olostep took too long to read Google Maps" };
  const json = (await res.json().catch(() => ({}))) as { result?: { json_content?: unknown }; error?: { message?: string } };
  if (!res.ok) return { error: `Olostep couldn't read Google Maps (${json?.error?.message ?? res.status})` };
  return { places: parseMapsJson(json.result?.json_content ?? null) };
}

async function viaPlaces(kind: string, city: string): Promise<{ places: MapsPlace[] } | { error: string }> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return { error: "no Google Places key" };
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.displayName,places.websiteUri,places.nationalPhoneNumber,places.formattedAddress,places.primaryTypeDisplayName,places.rating,places.userRatingCount,places.businessStatus,places.location",
    },
    body: JSON.stringify({ textQuery: mapsQuery(kind, city), pageSize: 20, languageCode: "en", regionCode: "IN" }),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!res) return { error: "Google Places took too long" };
  const json = (await res.json().catch(() => ({}))) as { places?: unknown[]; error?: { message?: string } };
  if (!res.ok) return { error: `Google Places said no (${json?.error?.message?.slice(0, 80) ?? res.status})` };
  return { places: parseMapsJson({ places: json.places ?? [] }) };
}

// Saved Maps answers for several kinds at once (free).
export async function savedMaps(kinds: string[], city: string): Promise<Map<string, MapsAnswer>> {
  const hits = await readCacheMany<MapsAnswer>(kinds.map((k) => mapsKey(k, city)));
  const out = new Map<string, MapsAnswer>();
  for (const k of kinds) {
    const h = hits.get(mapsKey(k, city));
    if (h?.ok) out.set(k, h.data);
  }
  return out;
}

// A new Maps search (costs Olostep credits, or a Places call). Only saved
// when something useful came back, so an outage doesn't stick.
export async function searchMaps(kind: string, city: string): Promise<MapsAnswer> {
  const errors: string[] = [];
  let answer: (MapsAnswer & { via: "olostep" | "google_places" }) | null = null;
  const o = await viaOlostep(kind, city);
  if ("places" in o && o.places.some((p) => p.website)) answer = { places: o.places, via: "olostep" };
  else if ("error" in o) errors.push(o.error);
  if (!answer) {
    const g = await viaPlaces(kind, city);
    if ("places" in g && g.places.length) answer = { places: g.places, via: "google_places" };
    else if ("error" in g && g.error !== "no Google Places key") errors.push(g.error);
  }
  if (!answer) {
    // Olostep answered but with no business websites (a broad search can
    // land on a map area): remember that, so we don't pay again for it.
    if ("places" in o) {
      await writeCache(mapsKey(kind, city), "olostep", true, { places: o.places, via: "olostep" }).catch(() => {});
      return { places: o.places, via: "olostep" };
    }
    return { places: [], via: "none", error: errors.join("; ") || "Google Maps gave nothing" };
  }
  await writeCache(mapsKey(kind, city), answer.via, true, answer).catch(() => {});
  // Phone, address and category per business, for later steps and the screen.
  await Promise.all(
    answer.places
      .filter((p) => p.website)
      .map((p) => writeCache(`maps_place:${urlKey(p.website!).split("/")[0]}`, answer!.via, true, p).catch(() => {})),
  );
  return answer;
}

const domainOf = (website: string) => urlKey(website).split("/")[0];

// One business on Google Maps, by name and city (Google Places, needs
// GOOGLE_PLACES_API_KEY). Saved as geo:<site>, even when nothing is found,
// so each business is looked up only once. null = can't tell (no key, or
// Google didn't answer); { found: false } = Google has no such place.
export async function placeFor(name: string, city: string | null, website: string): Promise<{ found: true; place: MapsPlace } | { found: false } | null> {
  const d = domainOf(website);
  const savedMaps = await readCache<MapsPlace>(`maps_place:${d}`).catch(() => null);
  if (savedMaps?.ok) return { found: true, place: savedMaps.data };
  const saved = await readCache<MapsPlace & { lat: number | null }>(`geo:${d}`).catch(() => null);
  if (saved) return saved.ok && saved.data.name ? { found: true, place: saved.data } : { found: false };
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return null;
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.displayName,places.websiteUri,places.nationalPhoneNumber,places.formattedAddress,places.primaryTypeDisplayName,places.rating,places.userRatingCount,places.location,places.businessStatus",
    },
    body: JSON.stringify({ textQuery: [name, city].filter(Boolean).join(", "), pageSize: 3, languageCode: "en", regionCode: "IN" }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res || !res.ok) return null; // a key or network problem: try again later
  const json = (await res.json().catch(() => ({}))) as { places?: unknown[] };
  const places = parseMapsJson({ places: json.places ?? [] });
  // Prefer the place whose website is this site; else the first, if the name fits.
  const same = places.find((p) => p.website && domainOf(p.website) === d);
  const close = places.find((p) => p.name.toLowerCase().split(/\s+/)[0] === name.toLowerCase().split(/\s+/)[0]);
  const best = same ?? close ?? null;
  await writeCache(`geo:${d}`, "google_places", !!best, best ?? { lat: null, lng: null }).catch(() => {});
  return best ? { found: true, place: best } : { found: false };
}
