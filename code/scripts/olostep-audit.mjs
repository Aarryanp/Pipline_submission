// Audit one or more business websites with Olostep, from the command line.
// Script first, screen second: every step worked as a script before it got a screen. This is the engine the app uses.
//
//   node --experimental-strip-types --no-warnings scripts/olostep-audit.mjs kunalhospital.com
//   npm run audit -- kunalhospital.com zedgecounselling.com
//
// Options:
//   --budget 40      most Olostep credits to spend per site (default 40)
//   --no-profile     skip the structured read of their content (saves 10 credits)
//   --cache-only     never call Olostep; only show what's already saved
//
// Needs OLOSTEP_API_KEY in .env.local (or the environment). Every Olostep answer
// is saved in .olostep-cache/ so running it again costs nothing.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { auditSite } from "../lib/site-audit.ts";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const sites = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--budget");
if (!sites.length) {
  console.log("Usage: npm run audit -- <website> [more websites] [--budget 40] [--no-profile] [--cache-only]");
  process.exit(1);
}

// Read .env.local without a library.
async function loadEnv() {
  try {
    const text = await readFile(new URL("../.env.local", import.meta.url), "utf8");
    for (const line of text.split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // no .env.local: fine
  }
}
await loadEnv();

const dir = new URL("../.olostep-cache/", import.meta.url);
await mkdir(dir, { recursive: true });
const safe = (s) => s.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.-]+/g, "_").slice(0, 180);
const file = (key) => new URL(safe(key) + ".json", dir);
const cache = {
  async get(key) {
    try {
      return JSON.parse(await readFile(file(key), "utf8"));
    } catch {
      return null;
    }
  },
  async set(key, value) {
    await writeFile(file(key), JSON.stringify(value, null, 2));
  },
};

// Free link check: a plain request to each address, no Olostep credit.
async function checkLinks(urls) {
  return Promise.all(
    urls.map(async (url) => {
      try {
        let res = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(10_000) });
        if (res.status === 405 || res.status === 403) res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(10_000) });
        return { url, status: res.status };
      } catch {
        return { url, status: null }; // couldn't tell: not counted as broken
      }
    }),
  );
}

const apiKey = flag("--cache-only") ? null : (process.env.OLOSTEP_API_KEY || null);
if (!apiKey && !flag("--cache-only")) console.log("No OLOSTEP_API_KEY found: only saved results will be used.\n");

let total = 0;
for (const site of sites) {
  const log = [];
  const started = Date.now();
  const a = await auditSite(site, { apiKey, cache, log, maxCredits: Number(option("--budget", "40")), checkLinks, withProfile: !flag("--no-profile") });
  const paid = log.filter((l) => !l.cached).reduce((n, l) => n + l.credits, 0);
  total += paid;
  await writeFile(new URL(`report-${safe(site)}.json`, dir), JSON.stringify(a, null, 2));

  console.log(`\n=== ${a.url}  (${((Date.now() - started) / 1000).toFixed(1)} s, ~${paid} new credits)`);
  console.log(a.opens ? `Opens. ${a.pagesOnSite} pages on the site; read ${a.pagesRead.filter((p) => p.ok).length}: ${a.pagesRead.map((p) => p.kind).join(", ")}` : `Does not open: ${a.openError}`);
  if (a.parked) console.log("Parked: the address shows a 'for sale' page.");
  if (a.screenshot) console.log(`Screenshot: ${a.screenshot}`);
  if (a.emails.length) console.log(`Emails: ${a.emails.join(", ")}`);
  if (a.socials.length) console.log(`Socials: ${a.socials.join(", ")}`);
  if (a.brokenLinks.length) console.log(`Broken links: ${a.brokenLinks.map((l) => `${l.url} (${l.status})`).join(", ")}`);
  if (a.profile) console.log(`Their content: ${JSON.stringify(a.profile).slice(0, 400)}`);
  console.log("Problems:");
  for (const f of a.findings) console.log(`  ${f.hard ? "[hard]" : "[soft]"} ${f.problem}: ${f.evidence}`);
  if (!a.findings.length) console.log("  none found");
  if (a.skipped.length) console.log(`Skipped: ${a.skipped.join("; ")}`);
}
console.log(`\nNew Olostep credits used (estimate): ~${total}. Reports saved in .olostep-cache/`);
