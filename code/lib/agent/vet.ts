import { readCacheMany, urlKey } from "@/lib/agent/cache";
import { badName, nameFromDomain, siteDomain } from "@/lib/business-filter";
import { askJson, hasAI } from "@/lib/gemini";
import { createAdminClient } from "@/lib/supabase/admin";

// Is this website really one local business of the kind the student searched
// for, in that city? And what is the business called? (6 Dec: a cafe search
// gave MakeMyTrip, "Nagpur Metro" and "Contact Us"; a college search gave
// software firms.) lib/business-filter.ts drops the obvious ones for free;
// Gemini judges the rest in ONE call per search, from the page title and
// address only (no site is opened, so no Olostep credits). Each answer is
// saved per website, type and city, so a site is only ever judged once.

export type Verdict = { keep: boolean; name: string };
export type Candidate = { website: string; name?: string; title?: string; snippet?: string };

const keyFor = (kind: string, city: string, website: string) => `fit:v1:${kind.trim().toLowerCase()}|${city.trim().toLowerCase()}|${urlKey(website).split("/")[0]}`;

// kind: what was picked ("Health"); about: what that covers, in words.
export async function vetSites(kind: string, city: string, about: string, items: Candidate[]): Promise<Map<string, Verdict>> {
  const out = new Map<string, Verdict>();
  if (!items.length) return out;
  const saved = await readCacheMany<Verdict>(items.map((c) => keyFor(kind, city, c.website)));
  const todo: Candidate[] = [];
  for (const c of items) {
    const hit = saved.get(keyFor(kind, city, c.website));
    if (hit) out.set(c.website, hit.data);
    else todo.push(c);
  }
  if (!todo.length || !hasAI()) return out;

  const list = todo.slice(0, 40);
  const lines = list.map((c, i) => {
    const bits = [c.title || c.name || "", c.website];
    if (c.snippet) bits.push(c.snippet.slice(0, 160));
    return `${i + 1}. ${bits.filter(Boolean).join(" — ")}`;
  });
  const prompt = `A student builds and fixes websites for small local businesses. They searched for: ${kind} in ${city}, meaning any ${about}.
Below are web search results (page title — address — snippet). For each one, decide:
keep = true only if the address is the OWN website of ONE real, small or medium, owner-run ${about.split(" (")[0]} located in ${city} (or a nearby suburb), where the owner or a small team would read an email.
keep = false for: directories, "top 10" or listing pages, booking, travel, food delivery or review apps, news, blogs, government or public transport, universities, colleges, big hospitals, big national or international brands and chains, software, IT or marketing companies (unless that is what was searched for), and anything that is not this kind of business in ${city}.
name = the business's real name as its customers would say it, short (for example "Mauji Cafe" or "Dr. Joshi's Dental Clinic"). Never a page name like "Contact Us", "Portfolio" or "Syllabus", and never a slogan. If the title doesn't show the name, work it out from the web address.
If you are not sure, keep = false.

${lines.join("\n")}`;
  const schema = {
    type: "OBJECT",
    properties: {
      results: {
        type: "ARRAY",
        items: { type: "OBJECT", properties: { n: { type: "INTEGER" }, keep: { type: "BOOLEAN" }, name: { type: "STRING" } }, required: ["n", "keep", "name"] },
      },
    },
    required: ["results"],
  };

  // At most 20 seconds: if Gemini is busy, the free rules alone decide.
  const answer = await Promise.race([
    askJson<{ results: { n: number; keep: boolean; name: string }[] }>(prompt, schema, { temperature: 0, timeoutMs: 15_000 }).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 20_000)),
  ]);
  if (!answer?.results) return out;

  const rows: { key: string; source: string; ok: boolean; data: Verdict; fetched_at: string }[] = [];
  for (const r of answer.results) {
    const c = list[r.n - 1];
    if (!c || out.has(c.website)) continue;
    const domain = siteDomain(c.website) ?? c.website;
    const name = (r.name ?? "").trim();
    const v: Verdict = { keep: Boolean(r.keep), name: name && !badName(name) ? name : c.name && !badName(c.name) ? c.name : nameFromDomain(domain, city) };
    out.set(c.website, v);
    rows.push({ key: keyFor(kind, city, c.website), source: "gemini", ok: true, data: v, fetched_at: new Date().toISOString() });
  }
  if (rows.length) await createAdminClient().from("fetch_cache").upsert(rows);
  return out;
}
