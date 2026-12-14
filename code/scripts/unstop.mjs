// Read live opportunities from Unstop through Olostep, and rank them for a
// student. Script first, screen second (CLAUDE.md).
//
//   npm run unstop -- internships "web development"
//   npm run unstop -- hackathons --skills web,design --interests fintech --city Nagpur
//
// Every page is saved in .olostep-cache/, so running again costs nothing for 6 hours.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fetchUnstop } from "../lib/unstop.ts";
import { rankOpportunities } from "../lib/match.ts";

const args = process.argv.slice(2);
const opt = (n, f) => (args.includes(n) ? args[args.indexOf(n) + 1] : f);
const plain = args.filter((a, i) => !a.startsWith("--") && !(args[i - 1] ?? "").startsWith("--"));
const kind = plain[0] ?? "internships";
const search = plain[1] ?? "";

try {
  for (const line of (await readFile(new URL("../.env.local", import.meta.url), "utf8")).split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}

const dir = new URL("../.olostep-cache/", import.meta.url);
await mkdir(dir, { recursive: true });
const file = (k) => new URL(k.replace(/[^a-zA-Z0-9.-]+/g, "_") + ".json", dir);
const cache = {
  async get(k) { try { return JSON.parse(await readFile(file(k), "utf8")); } catch { return null; } },
  async set(k, v) { await writeFile(file(k), JSON.stringify(v, null, 2)); },
};

const log = [];
const page = await fetchUnstop(kind, search, 1, { apiKey: args.includes("--cache-only") ? null : process.env.OLOSTEP_API_KEY ?? null, cache, log });
if (!page) { console.log("Nothing came back from Unstop."); process.exit(1); }
console.log(`${page.total} open ${kind}${search ? ` for "${search}"` : ""} on Unstop (page 1 of ${page.lastPage}). Credits: ${log.reduce((n, l) => n + l.credits, 0)}\n`);

const student = {
  skills: (opt("--skills", "web")).split(",").filter(Boolean),
  goals: (opt("--goals", "internship,freelance")).split(",").filter(Boolean),
  interests: (opt("--interests", "")).split(",").filter(Boolean),
  city: opt("--city", "Nagpur"),
  year: null,
};
for (const m of rankOpportunities(page.items, student).slice(0, 8)) {
  const o = m.opportunity;
  console.log(`[${m.score}] ${o.title} · ${o.org}`);
  console.log(`     ${[o.pay, o.mode, o.deadline?.slice(0, 10) && `closes ${o.deadline.slice(0, 10)}`, o.applicants !== null && `${o.applicants} applied`].filter(Boolean).join(" · ")}`);
  if (o.skills.length) console.log(`     skills: ${o.skills.slice(0, 6).join(", ")}`);
  if (m.reasons.length) console.log(`     why: ${m.reasons.join("; ")}`);
  console.log(`     ${o.url}`);
}
