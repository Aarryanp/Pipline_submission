// "Check this company" with Olostep Answers, from the command line.
// Script first, screen second (CLAUDE.md).
//
//   npm run check-company -- "Webora" "Frontend Web Developer Internship"
//
// 20 Olostep credits a new check. The answer is saved in .olostep-cache/,
// so running it again for the same company costs nothing for 30 days.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { checkCompany } from "../lib/company-check.ts";

const [org, role = "internship"] = process.argv.slice(2);
if (!org) {
  console.log('Usage: npm run check-company -- "Company name" "Role"');
  process.exit(1);
}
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
const check = await checkCompany(org, role, { apiKey: process.env.OLOSTEP_API_KEY ?? null, cache, log });
if (!check) { console.log("No saved check and no OLOSTEP_API_KEY, so nothing to show."); process.exit(1); }
console.log(`${check.org}: ${check.verdict.toUpperCase()}  (credits used: ${log.reduce((n, l) => n + l.credits, 0)})`);
for (const [k, v] of [["website", check.website], ["what they do", check.whatTheyDo], ["founded", check.founded], ["size", check.size], ["based in", check.basedIn]]) if (v) console.log(`  ${k}: ${v}`);
for (const w of check.warnings) console.log(`  ! ${w}`);
for (const g of check.good) console.log(`  + ${g}`);
for (const s of check.sources) console.log(`  source: ${s}`);
