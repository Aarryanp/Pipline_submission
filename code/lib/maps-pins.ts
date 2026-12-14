import { after } from "next/server";
import { readCacheMany, urlKey } from "@/lib/agent/cache";
import { placeFor } from "@/lib/maps-find";
import type { MapsPlace } from "@/lib/maps-parse";
import type { LeadCard } from "@/lib/types";

// Where each business in Clients sits on the map, and its phone (6 Dec).
// Businesses found through Google Maps already have their spot saved
// (maps_place:<site>). For the others, Google Places is asked once per
// business (lib/maps-find.ts placeFor), at most 5 a page visit and after the
// page has been sent, so the screen never waits.

export type Pin = { lat: number; lng: number; phone?: string | null; rating?: number | null; category?: string | null };
export type MapsInfo = { pins: Record<string, Pin>; phones: Record<string, string> };
const domainOf = (website: string) => urlKey(website).split("/")[0];
const LOOKUPS_PER_VISIT = 5;
const busy = new Set<string>();

export async function pinsFor(leads: LeadCard[]): Promise<MapsInfo> {
  const withSite = leads.filter((l) => l.website);
  const out: MapsInfo = { pins: {}, phones: {} };
  if (!withSite.length) return out;
  const keys = withSite.flatMap((l) => [`maps_place:${domainOf(l.website!)}`, `geo:${domainOf(l.website!)}`]);
  const saved = await readCacheMany<MapsPlace>(keys).catch(() => new Map());
  const missing: LeadCard[] = [];
  for (const l of withSite) {
    const d = domainOf(l.website!);
    const hit = saved.get(`maps_place:${d}`)?.data ?? saved.get(`geo:${d}`)?.data;
    if (hit?.phone) out.phones[l.key] = hit.phone;
    if (hit && typeof hit.lat === "number" && typeof hit.lng === "number") out.pins[l.key] = { lat: hit.lat, lng: hit.lng, phone: hit.phone ?? null, rating: hit.rating ?? null, category: hit.category ?? null };
    else if (!saved.has(`geo:${d}`)) missing.push(l);
  }
  const todo = missing.filter((l) => !busy.has(l.key)).slice(0, LOOKUPS_PER_VISIT);
  if (process.env.GOOGLE_PLACES_API_KEY && todo.length) {
    todo.forEach((l) => busy.add(l.key));
    try {
      after(() => Promise.all(todo.map((l) => placeFor(l.companyName, l.city, l.website!).catch(() => null).finally(() => busy.delete(l.key)))));
    } catch {
      todo.forEach((l) => busy.delete(l.key));
    }
  }
  return out;
}

export { samplePins } from "@/lib/maps-parse";
