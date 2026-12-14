import { urlKey } from "@/lib/agent/cache";
import { vetSites } from "@/lib/agent/vet";
import { badName, nameFromDomain, notABusinessSite, siteDomain } from "@/lib/business-filter";
import { aboutGroup, businessTypeFor, groupOf, sectorsFor } from "@/lib/business-types";
import { findCompanies } from "@/lib/crustdata";
import { createAdminClient } from "@/lib/supabase/admin";
import { crustdataLive, olostepLive } from "@/lib/agent/settings";
import { findWithOlostep } from "@/lib/olostep-find";
import { isStartupKind } from "@/lib/startup-lists";
import { findStartups } from "@/lib/startup-find";

// Step 1: pick businesses for one search and claim them for this student.
// 1. Reuse businesses already saved in Supabase (free) that nobody claimed.
// 2. Not enough? Search the web with Olostep (OLOSTEP_LIVE=on), or Crustdata as a backup (CRUSTDATA_LIVE=on).
// 3. Claim them, so no other student pitches the same business.
// 6 Dec: a broad kind (Health) takes in its smaller kinds, and saved
// businesses that turn out not to be a local business's own site (MakeMyTrip,
// a college syllabus page...) are let go: dropped from this student's list
// if nobody checked them yet, and never picked again.

export type FoundLead = { id: string; name: string; website: string | null };

export async function findForSearch(opts: { studentId: string; sector: string; city: string; count: number; onStep?: (text: string) => void }): Promise<{ leads: FoundLead[]; note: string }> {
  const db = createAdminClient();
  const { studentId, sector, city, count } = opts;
  const step = opts.onStep ?? (() => {});
  step(`Looking at businesses you already have for ${sector.toLowerCase()} in ${city}`);

  // Leave out businesses that are finished for this student: skipped by the
  // quality gate, or already drafted. Ones that passed but have no draft yet
  // (no email found, or the draft failed) are picked again, so the next search
  // can finish them. Their saved checks are reused, so this costs nothing.
  const [{ data: audited }, { data: pitched }] = await Promise.all([
    db.from("audits").select("company_id, passed_gate").eq("student_id", studentId),
    db.from("pitches").select("company_id").eq("student_id", studentId),
  ]);
  const done = new Set([
    ...(audited ?? []).filter((a) => !a.passed_gate).map((a) => a.company_id as string),
    ...(pitched ?? []).map((p) => p.company_id as string),
  ]);
  // Startups come from all of India, so they aren't filtered by city.
  const byCity = db.from("companies").select("id, name, website, claimed_by").in("sector", sectorsFor(sector));
  const { data: saved } = await (isStartupKind(sector) ? byCity : byCity.ilike("city", city))
    .or(`claimed_by.is.null,claimed_by.eq.${studentId}`)
    .order("created_at");
  // Never-checked businesses first, then ones waiting for a draft.
  const checked = new Set((audited ?? []).map((a) => a.company_id as string));
  let pool = (saved ?? []).filter((c) => !done.has(c.id)).sort((a, b) => Number(checked.has(a.id)) - Number(checked.has(b.id)));

  // Tidy the saved ones that nobody has checked yet (free rules, then one
  // Gemini call for the ones it hasn't judged before).
  const group = groupOf(sector);
  const about = group ? aboutGroup(group) : `${sector.toLowerCase()} business`;
  // Startups come from official lists, not web searches, so they skip this.
  const startups = isStartupKind(sector);
  const unchecked = startups ? [] : pool.filter((c) => !checked.has(c.id) && c.website);
  if (unchecked.length) step(`Checking ${unchecked.length} saved ${unchecked.length === 1 ? "business" : "businesses"} with AI`);
  const verdicts = await vetSites(
    group ?? sector,
    city,
    about,
    unchecked.filter((c) => !notABusinessSite(c.website!)).map((c) => ({ website: c.website!, name: c.name })),
  );
  const letGo: string[] = [];
  const renames: { id: string; name: string }[] = [];
  for (const c of unchecked) {
    const v = verdicts.get(c.website!);
    if (notABusinessSite(c.website!) || (v && !v.keep)) letGo.push(c.id);
    else {
      const better = v?.name && v.name !== c.name && badName(c.name) ? v.name : badName(c.name) ? nameFromDomain(siteDomain(c.website!) ?? "", city) : null;
      if (better) {
        renames.push({ id: c.id, name: better });
        c.name = better;
      }
    }
  }
  if (letGo.length) {
    pool = pool.filter((c) => !letGo.includes(c.id));
    await db.from("companies").update({ claimed_by: null }).in("id", letGo).eq("claimed_by", studentId);
  }
  await Promise.all(renames.map((r) => db.from("companies").update({ name: r.name }).eq("id", r.id)));

  let crustNote = "";
  // Every website already in the database (any student), so none is added twice.
  const knownSites = async () => {
    const { data: all } = await db.from("companies").select("website");
    return new Set((all ?? []).map((c) => (c.website ? urlKey(c.website).split("/")[0] : "")).filter(Boolean));
  };
  const addNew = async (found: { name: string; website: string | null; kind?: string; size?: string | null; crustdataId?: string | null; city?: string | null }[]) => {
    const known = await knownSites();
    const fresh = found.filter((c) => c.website && !known.has(urlKey(c.website).split("/")[0]));
    if (!fresh.length) return 0;
    const { data: inserted } = await db
      .from("companies")
      .insert(fresh.map((c) => ({ name: c.name, website: c.website, sector: c.kind ?? sector, city: c.city ?? city, size: c.size ?? null, crustdata_id: c.crustdataId ?? null })))
      .select("id, name, website, claimed_by");
    pool = pool.concat(inserted ?? []);
    return inserted?.length ?? 0;
  };

  if (startups) {
    // 7 Dec: startups to ask for work, from Startup India and YC's directory.
    // crustdata_id keeps which list it came from ("startupindia:<id>", "yc:<slug>").
    if (pool.length < count) {
      // [Olostep] Startups: Olostep opens the Startup India and Y Combinator lists.
      const { startups: found, note } = await findStartups({ known: await knownSites(), want: count - pool.length, onStep: step });
      await addNew(found.map((s) => ({ name: s.name, website: s.website, kind: "Startups", size: s.size, crustdataId: s.sourceId, city: s.city })));
      crustNote = note;
    }
  } else if (pool.length < count && olostepLive()) {
    // One new web search a run, two for a big run: credits are scarce.
    // [Olostep] Find businesses: Google Maps parser first, then Olostep Search.
    const { businesses, note } = await findWithOlostep(sector, city, { known: await knownSites(), want: count - pool.length, maxNew: count > 10 ? 2 : 1, onStep: step });
    await addNew(businesses);
    crustNote = note;
  }
  if (!startups && pool.length < count && crustdataLive()) {
    const type = businessTypeFor(sector);
    if (type?.industries.length) {
      const { companies } = await findCompanies(type, city, count - pool.length);
      crustNote += ` Crustdata found ${await addNew(companies)} new.`;
    }
  }
  if (!startups && pool.length < count && !olostepLive() && !crustdataLive()) crustNote = " Finding new businesses is switched off (OLOSTEP_LIVE), so only saved ones were used.";
  if (letGo.length) crustNote += ` Took ${letGo.length} off your list that weren't a local business's own website.`;

  step("Picking your businesses and saving them for you");
  const pick = pool.slice(0, count);
  const unclaimed = pick.filter((c) => !c.claimed_by).map((c) => c.id);
  let claimedNow = new Set<string>();
  if (unclaimed.length) {
    // "claimed_by is null" in the update itself, so two students can't claim the same one.
    const { data } = await db.from("companies").update({ claimed_by: studentId }).in("id", unclaimed).is("claimed_by", null).select("id");
    claimedNow = new Set((data ?? []).map((c) => c.id as string));
  }
  const leads = pick.filter((c) => c.claimed_by === studentId || claimedNow.has(c.id)).map((c) => ({ id: c.id, name: c.name, website: c.website }));
  const noun = startups ? (leads.length === 1 ? "startup" : "startups") : leads.length === 1 ? "business" : "businesses";
  const note = `${leads.length} ${noun} to check.${crustNote}`;
  return { leads, note };
}
