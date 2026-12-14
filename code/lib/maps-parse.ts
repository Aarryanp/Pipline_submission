// Pure helpers for Google Maps listings (no imports, so tests can run them).

export type MapsPlace = { name: string; website: string | null; phone: string | null; address: string | null; category: string | null; rating: number | null; reviews: number | null; lat?: number | null; lng?: number | null };
export type MapsAnswer = { places: MapsPlace[]; via: "olostep" | "google_places" | "none"; error?: string };

export const mapsQuery = (kind: string, city: string) => `${kind} in ${city}`;
export const mapsKey = (kind: string, city: string) => `maps:${mapsQuery(kind, city).toLowerCase()}`;
export const mapsUrl = (kind: string, city: string) => `https://www.google.com/maps/search/${encodeURIComponent(mapsQuery(kind, city)).replace(/%20/g, "+")}?hl=en`;

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

// Olostep's Maps parser answers either a list ({ places: [...] } or an array)
// or one place; field names differ a little by result, so accept both styles.
export function parseMapsJson(raw: unknown): MapsPlace[] {
  let j: unknown = raw;
  if (typeof j === "string") {
    try {
      j = JSON.parse(j);
    } catch {
      return [];
    }
  }
  const o = j as Record<string, unknown> | unknown[] | null;
  if (!o) return [];
  const list: unknown[] = Array.isArray(o)
    ? o
    : Array.isArray((o as Record<string, unknown>).places)
      ? ((o as Record<string, unknown>).places as unknown[])
      : Array.isArray((o as Record<string, unknown>).results)
        ? ((o as Record<string, unknown>).results as unknown[])
        : [o];
  const out: MapsPlace[] = [];
  for (const item of list) {
    const p = (item ?? {}) as Record<string, unknown>;
    const dn = p.displayName as { text?: string } | string | undefined;
    const name = str(p.title) ?? str(p.name) ?? (typeof dn === "string" ? str(dn) : str(dn?.text));
    if (!name) continue;
    if (p.permanentlyClosed === true || p.businessStatus === "CLOSED_PERMANENTLY") continue;
    const cats = Array.isArray(p.categories) ? (p.categories as unknown[]).map(str).filter(Boolean) : [];
    const ptd = p.primaryTypeDisplayName as { text?: string } | undefined;
    out.push({
      name,
      website: cleanWebsite(str(p.website) ?? str(p.websiteUri) ?? str(p.site)),
      phone: str(p.phone) ?? str(p.nationalPhoneNumber) ?? str(p.phoneUnformatted),
      address: str(p.address) ?? str(p.formattedAddress),
      category: str(p.categoryName) ?? str(p.type) ?? str(ptd?.text) ?? (cats[0] as string | null) ?? null,
      rating: num(p.totalScore) ?? num(p.rating),
      reviews: num(p.reviewsCount) ?? num(p.userRatingCount) ?? num(p.reviews),
      ...pointOf(p),
    });
  }
  return out;
}

// Where the place is on the map: Olostep says location.lat/lng, Google
// Places says location.latitude/longitude.
export function pointOf(p: Record<string, unknown>): { lat: number | null; lng: number | null } {
  const l = (p.location ?? p.geometry ?? {}) as Record<string, unknown>;
  const lat = num(l.lat) ?? num(l.latitude) ?? num(p.lat) ?? num(p.latitude);
  const lng = num(l.lng) ?? num(l.longitude) ?? num(p.lng) ?? num(p.longitude);
  return lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : { lat: null, lng: null };
}

// Maps sometimes gives a Google redirect or a tracking link; keep the site's own address.
export function cleanWebsite(url: string | null): string | null {
  if (!url) return null;
  try {
    let u = new URL(url.startsWith("http") ? url : `https://${url}`);
    if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.searchParams.get("q")) u = new URL(u.searchParams.get("q")!);
    if (/(^|\.)(google|goo\.gl|g\.page|facebook|instagram|wa\.me|whatsapp|linktr\.ee)/.test(u.hostname)) return null;
    return `https://${u.hostname}`;
  } catch {
    return null;
  }
}


// Clients rules (6 Dec, Aarryan): only real, active businesses go on: a
// Google rating, at least 10 reviews, their own website and a phone number.
export const MIN_REVIEWS = 10;
export function whyNotAClient(p: Pick<MapsPlace, "rating" | "reviews" | "website" | "phone">): string | null {
  if (!p.website) return "no website of its own";
  if (p.rating === null) return "no Google rating";
  if ((p.reviews ?? 0) < MIN_REVIEWS) return `fewer than ${MIN_REVIEWS} reviews`;
  if (!p.phone) return "no phone number";
  return null;
}

// How weak a checked website is, so the ones most likely to pay come first:
// each hard problem counts, plus how far the phone speed score is below 100.
export function weakness(findings: { hard: boolean; evidence: string }[] | null | undefined): number {
  if (!findings?.length) return 0;
  let n = findings.filter((f) => f.hard).length * 10 + findings.length * 2;
  for (const f of findings) {
    const m = f.evidence.match(/(\d{1,3})\s*(?:\/|out of)\s*100/);
    if (m) n += Math.max(0, 100 - Number(m[1])) / 2;
    if (/mobile check|isn't set up for phone/i.test(f.evidence)) n += 15;
  }
  return Math.round(n);
}

// A phone number as a WhatsApp link (India numbers without a country code get +91).
export function whatsappLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = phone.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("0")) d = `91${d.replace(/^0+/, "")}`;
  else if (d.length === 10) d = `91${d}`;
  return d.length >= 11 && d.length <= 15 ? `https://wa.me/${d}` : null;
}

// Example businesses (not signed in): spread around central Nagpur so the
// map has something to show.
export function samplePins(leads: { key: string }[]): { pins: Record<string, { lat: number; lng: number }>; phones: Record<string, string> } {
  const spots: [number, number][] = [[21.1466, 79.0882], [21.1352, 79.0613], [21.1243, 79.0466], [21.1559, 79.0805], [21.1172, 79.0712], [21.1418, 79.1145], [21.1625, 79.059], [21.129, 79.095], [21.1505, 79.0405], [21.1095, 79.056]];
  return { pins: Object.fromEntries(leads.map((l, i) => [l.key, { lat: spots[i % spots.length][0], lng: spots[i % spots.length][1] }])), phones: {} };
}
