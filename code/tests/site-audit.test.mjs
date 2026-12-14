// Tests for the Olostep site audit, with saved answers only (no credits spent).
import assert from "node:assert/strict";
import { test } from "node:test";
import { auditSite, cacheKey, pickKeyPages } from "../lib/site-audit.ts";

const now = new Date("2026-12-02T12:00:00Z");
const memory = (entries) => {
  const m = new Map(Object.entries(entries));
  return { get: async (k) => m.get(k) ?? null, set: async (k, v) => void m.set(k, v) };
};
const page = (markdown, extra = {}) => ({ markdown, screenshot: null, json: null, links: [], title: "Clinic", description: "A clinic", error: null, ...extra });

test("picks the contact, about and services pages from the site map", () => {
  const picked = pickKeyPages("https://clinic.in", [
    "https://clinic.in/blog/how-to-contact-your-doctor",
    "https://clinic.in/contact-us",
    "https://clinic.in/about",
    "https://clinic.in/services",
    "https://other.com/contact",
    "https://clinic.in/brochure.pdf",
  ]);
  assert.deepEqual(picked.map((p) => p.url), ["https://clinic.in/contact-us", "https://clinic.in/about", "https://clinic.in/services"]);
});

test("a parked domain is a hard problem and reads nothing else", async () => {
  const url = "https://medinsta.com";
  const cache = memory({
    [cacheKey("map", url)]: { urls: [url], error: null },
    [cacheKey("home", url)]: page("MedInsta.com — Premium Domain For Sale | Atom"),
  });
  const log = [];
  const a = await auditSite(url, { apiKey: null, cache, log, maxCredits: 40, now });
  assert.equal(a.parked, true);
  assert.equal(a.findings[0].hard, true);
  assert.equal(log.length, 2);
});

test("finds broken links, an old footer and the email on the contact page", async () => {
  const url = "https://clinic.in";
  const cache = memory({
    [cacheKey("map", url)]: { urls: [url, "https://clinic.in/contact"], error: null },
    [cacheKey("home", url)]: page("Welcome. Book an appointment. © 2019 Clinic", { links: ["https://clinic.in/contact", "https://clinic.in/old-page"] }),
    [cacheKey("page", "https://clinic.in/contact")]: page("Write to us at hello@clinic.in or call 98765 43210"),
    [cacheKey("emails", "https://clinic.in/contact")]: page(null, { json: { emails: ["hello@clinic.in"] } }),
    [cacheKey("socials", url)]: page(null, { json: { instagram: "https://instagram.com/clinic" } }),
    [cacheKey("profile", url)]: page(null, { json: { business_name: "Clinic", services: ["Dental"] } }),
  });
  const checkLinks = async (urls) => urls.map((u) => ({ url: u, status: u.endsWith("old-page") ? 404 : 200 }));
  const a = await auditSite(url, { apiKey: null, cache, log: [], maxCredits: 40, now, checkLinks });
  assert.deepEqual(a.emails, ["hello@clinic.in"]);
  assert.deepEqual(a.socials, ["https://instagram.com/clinic"]);
  assert.equal(a.copyrightYear, 2019);
  assert.equal(a.profile.services[0], "Dental");
  const problems = a.findings.filter((f) => f.hard).map((f) => f.problem);
  assert.ok(problems.includes("Broken links"));
  assert.ok(problems.includes("The site looks out of date"));
  assert.ok(!problems.includes("Hard to contact"));
});

test("stops spending once a site's credit budget is used up", async () => {
  let calls = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    calls++;
    return new Response(JSON.stringify({ urls: [], result: { markdown_content: "Hello, call 98765 43210", links_on_page: [] } }), { status: 200 });
  };
  try {
    const a = await auditSite("https://clinic.in", { apiKey: "test", cache: memory({}), log: [], maxCredits: 3, now });
    const paid = a.credits.filter((l) => !l.cached).reduce((n, l) => n + l.credits, 0);
    assert.ok(paid <= 3, `spent ${paid}`);
    assert.ok(a.skipped.length > 0);
    assert.equal(calls, a.credits.length);
  } finally {
    globalThis.fetch = realFetch;
  }
});
