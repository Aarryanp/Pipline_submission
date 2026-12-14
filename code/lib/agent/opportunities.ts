import { after } from "next/server";
import { cacheLife, cacheTag } from "next/cache";
import { readCacheMany, writeCache } from "@/lib/agent/cache";
import { olostepLive } from "@/lib/agent/settings";
import { fetchUnstop, type Opportunity, type UnstopKind, type UnstopPage } from "@/lib/unstop";
import { dedupeOpportunities, extraSourcesFor, fetchExtra } from "@/lib/more-sources";
import { kindsFor, rankOpportunities, searchMatches, searchWordsFor, type Match, type StudentForMatch } from "@/lib/match";
import { sampleOpportunities } from "@/lib/sample-opportunities";
import { goalList } from "@/lib/profile-options";
import type { Student } from "@/lib/types";
import { cleanResume, prioritySkills, projectsFor } from "@/lib/resume";

// Opportunities for one student: reads Unstop through Olostep (saved for 6
// hours and shared by everyone, so a page is paid for once), then ranks the
// listings for this student. Server only.

export function studentForMatch(s: Pick<Student, "skill_types" | "goal" | "city" | "year_or_grad"> & { interests?: string[] | null; resume?: unknown }): StudentForMatch {
  const resume = s.resume ? cleanResume(s.resume) : null;
  return { skills: s.skill_types ?? [], goals: goalList(s.goal), interests: s.interests ?? [], city: s.city, year: s.year_or_grad, priority: prioritySkills(resume), wants: resume?.wants ?? [], projects: projectsFor(resume) };
}

// Unstop listings are the same for everyone, so they're kept in two places
// besides the database: this server's memory for 10 minutes, and Vercel's
// shared cache for 30 minutes (every copy of the server can use it, so a
// fresh copy doesn't have to pull the big listings out of the database).
const MEMORY_MS = 10 * 60 * 1000;
const memory = new Map<string, { at: number; value: unknown }>();

async function sharedRow(key: string): Promise<unknown> {
  "use cache: remote";
  cacheTag("unstop");
  const hit = (await readCacheMany<unknown>([key])).get(key);
  if (!hit?.ok) {
    // Nothing saved yet: don't remember "nothing" for long.
    cacheLife("seconds");
    return null;
  }
  cacheLife({ stale: 300, revalidate: 1800, expire: 6 * 3600 });
  return hit.data;
}

const cache = {
  async get(key: string): Promise<unknown> {
    const kept = memory.get(key);
    if (kept && Date.now() - kept.at < MEMORY_MS) return kept.value;
    let value: unknown = null;
    try {
      value = await sharedRow(key);
    } catch {
      // no database: nothing saved
    }
    if (value) memory.set(key, { at: Date.now(), value });
    return value;
  },
  async set(key: string, value: unknown) {
    memory.set(key, { at: Date.now(), value });
    try {
      await writeCache(key, "unstop", true, value);
    } catch {
      // no database: nothing to save into
    }
  },
};

const apiKey = () => (olostepLive() && process.env.OLOSTEP_API_KEY) || null;
const later = (job: () => Promise<unknown>) => after(job);
// Only a search the student typed waits for a page we've never read; the
// rest show what's saved now and read the missing pages in the background.
// 6 Dec: each kind is also read from Internshala (internships, jobs) and
// Devfolio (hackathons). The pages come back together as one list.
// offline: only what is already saved, never a new Olostep read (phone alerts).
const read = async (kind: UnstopKind, search: string, wait = false, offline = false): Promise<UnstopPage | null> => {
  const opts = { apiKey: offline ? null : apiKey(), cache, background: later, waitForNew: wait };
  // [Olostep] Every Opportunities source is read through Olostep Scrapes:
  // Unstop, Internshala, Devfolio, Wellfound and NCS, all at the same time.
  const pages = await Promise.all([fetchUnstop(kind, search, 1, opts), ...extraSourcesFor(kind).map((s) => fetchExtra(s, kind, search, opts))]);
  const got = pages.filter((p): p is UnstopPage => !!p);
  if (!got.length) return null;
  // The oldest page decides "Updated … ago", so the line never overstates how fresh it is.
  const oldest = got.map((p) => p.fetchedAt).sort()[0];
  return { ...got[0], items: got.flatMap((p) => p.items), total: got.reduce((n, p) => n + p.total, 0), fetchedAt: oldest };
};

// pending: your own search words whose listings are still being read in the
// background (the screen says so, and refreshes itself when they arrive).
export type OpportunityFeed = { matches: Match[]; example: boolean; kinds: UnstopKind[]; searched: string[]; total: number; pending: string[]; updatedAt?: string | null };

// kind: one Unstop kind, or "for-you" (the kinds and words from the profile).
// examples: when nothing has been read yet, show example listings (visitors
// who aren't signed in). Signed-in students get an empty list instead.
export async function opportunitiesFor(student: StudentForMatch, kind: UnstopKind | "for-you", search: string, examples = true, offline = false): Promise<OpportunityFeed> {
  const kinds = kind === "for-you" ? kindsFor(student).slice(0, 2) : [kind];
  const words = search.trim() ? [search.trim()] : kind === "for-you" ? searchWordsFor(student).slice(0, 2) : [""];
  const jobs: Promise<UnstopPage | null>[] = [];
  const asked: string[] = [];
  const typed = Boolean(search.trim());
  for (const k of kinds)
    for (const w of words.length ? words : [""]) {
      jobs.push(read(k, w, typed, offline));
      asked.push(w);
    }
  // For-you also reads the plain newest list, so a narrow search still shows something.
  if (kind === "for-you")
    for (const k of kinds) {
      jobs.push(read(k, "", false, offline));
      asked.push("");
    }
  const got = await Promise.all(jobs);
  // A missing page while Olostep is on is being read in the background now.
  const pending = apiKey() ? [...new Set(got.flatMap((p, i) => (!p && asked[i] ? [asked[i]] : [])))] : [];
  const pages = got.filter((p): p is UnstopPage => !!p);
  const all: Opportunity[] = dedupeOpportunities(pages.flatMap((p) => p.items));
  if (!all.length && !examples) return { matches: [], example: false, kinds, searched: words, total: 0, pending };
  if (!all.length) {
    const pool = sampleOpportunities.filter((o) => kinds.includes(o.kind));
    return { matches: rankOpportunities(pool.length ? pool : sampleOpportunities, student), example: true, kinds, searched: words, total: 0, pending };
  }
  // A typed word: only listings that really say it (whole words), best place first.
  const matches = typed ? searchMatches(rankOpportunities(all, student), search) : rankOpportunities(all, student);
  return { matches, example: false, kinds, searched: words, total: typed ? matches.length : pages.reduce((n, p) => n + p.total, 0), pending, updatedAt: pages.map((p) => p.fetchedAt).sort()[0] ?? null };
}

// Everything the Opportunities screen needs in one go: the for-you list and
// the newest of each kind, ranked for this student. Tabs then switch instantly
// in the browser. With a search word, every kind is searched for it.
export async function opportunityBoard(student: StudentForMatch, search: string, examples = true, offline = false) {
  const kinds = ["internships", "jobs", "hackathons", "competitions"] as UnstopKind[];
  const [forYou, ...perKind] = await Promise.all([
    search.trim() ? Promise.resolve(null) : opportunitiesFor(student, "for-you", "", examples, offline),
    ...kinds.map((k) => opportunitiesFor(student, k, search, examples, offline)),
  ]);
  const byKind = Object.fromEntries(kinds.map((k, i) => [k, perKind[i]])) as Record<UnstopKind, OpportunityFeed>;
  const all = forYou ?? { matches: searchMatches(rankOpportunities(dedupeOpportunities(kinds.flatMap((k) => byKind[k].matches.map((m) => m.opportunity))), student), search), example: kinds.every((k) => byKind[k].example), kinds, searched: [search], total: kinds.reduce((n, k) => n + byKind[k].total, 0), pending: [...new Set(kinds.flatMap((k) => byKind[k].pending))], updatedAt: kinds.map((k) => byKind[k].updatedAt).filter((x): x is string => !!x).sort()[0] ?? null };
  return { forYou: all, byKind };
}
