import { createAdminClient } from "@/lib/supabase/admin";

// Saved replies from paid or slow tools (Olostep, Crustdata, PageSpeed,
// Google Places), in the Supabase table fetch_cache. Every tool call looks
// here first and saves its answer here, so we never pay for the same thing
// twice. Only server code can read the table (it has no row-level policies).

export type CacheSource = "olostep" | "crustdata" | "pagespeed" | "google_places" | "unstop" | "gemini" | "agent";

// The same address written a few ways (http/https, www, a trailing slash)
// gives the same key.
export function urlKey(url: string): string {
  return url.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");
}

export async function readCache<T>(key: string): Promise<{ ok: boolean; data: T } | null> {
  const { data } = await createAdminClient().from("fetch_cache").select("ok, data").eq("key", key).maybeSingle();
  return data ? { ok: data.ok as boolean, data: data.data as T } : null;
}

// Many saved replies in one trip to the database (missing keys are left out).
export async function readCacheMany<T>(keys: string[]): Promise<Map<string, { ok: boolean; data: T }>> {
  const out = new Map<string, { ok: boolean; data: T }>();
  if (!keys.length) return out;
  const { data } = await createAdminClient().from("fetch_cache").select("key, ok, data").in("key", keys);
  for (const r of data ?? []) out.set(r.key as string, { ok: r.ok as boolean, data: r.data as T });
  return out;
}

export async function writeCache(key: string, source: CacheSource, ok: boolean, data: unknown): Promise<void> {
  await createAdminClient().from("fetch_cache").upsert({ key, source, ok, data, fetched_at: new Date().toISOString() });
}

// All pages we've already read for one website (home, contact, about),
// so the contact step can look for an email without paying for a new read.
export async function cachedPagesFor(url: string): Promise<string[]> {
  const domain = urlKey(url).split("/")[0];
  const { data } = await createAdminClient()
    .from("fetch_cache")
    .select("data")
    .eq("source", "olostep")
    .eq("ok", true)
    .like("key", `olostep:${domain.replace(/[%_]/g, "\\$&")}%`);
  return (data ?? []).map((r) => (r.data as { markdown?: string }).markdown ?? "").filter(Boolean);
}
