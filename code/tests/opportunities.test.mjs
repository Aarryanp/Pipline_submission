import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed, toOpportunity, fetchUnstop, feedUrl } from "../lib/unstop.ts";
import { rankOpportunities, scoreOpportunity, kindsFor } from "../lib/match.ts";

const raw = {
  id: 7,
  title: "Frontend Web Developer Internship",
  subtype: "internships",
  seo_url: "https://unstop.com/internships/x-7",
  region: "online",
  organisation: { name: "Acme" },
  required_skills: [{ skill_name: "React.js" }, { skill_name: "UI/UX Design" }],
  jobDetail: { show_salary: 1, min_salary: 10000, max_salary: 15000, type: "wfh" },
  end_date: "2026-12-20T00:00:00+05:30",
  registerCount: 12,
  details: "<p>Build &amp; ship</p>",
};
const now = Date.parse("2026-12-03T12:00:00+05:30");

test("reads the Unstop feed that Olostep returns inside <pre>", () => {
  const html = `<html><body><pre>${JSON.stringify({ data: { data: [raw], last_page: 3, total: 41 } }).replace(/</g, "&lt;")}</pre></body></html>`;
  const feed = parseFeed(html);
  assert.equal(feed.total, 41);
  const o = toOpportunity(feed.rows[0], "internships");
  assert.equal(o.id, "unstop:7");
  assert.equal(o.pay, "₹10,000 – ₹15,000 a month");
  assert.equal(o.mode, "online");
  assert.deepEqual(o.skills, ["React.js", "UI/UX Design"]);
  assert.equal(o.summary, "Build & ship");
});

test("matching explains why, and closed listings drop out", () => {
  const o = toOpportunity(raw, "internships");
  const s = { skills: ["web", "design"], goals: ["internship"], interests: [], city: "Nagpur", year: null };
  const m = scoreOpportunity(o, s, now);
  // Fields like web development or design raise the score but are never
  // named as "your skill" on the card (8 Dec): lines name real skills only.
  assert.ok(m.score > 30);
  assert.ok(!m.reasons.some((r) => /your (web development|design) skill/i.test(r)), m.reasons.join(" | "));
  const closed = { ...o, id: "unstop:8", deadline: "2026-11-01T00:00:00+05:30" };
  const ranked = rankOpportunities([closed, o], s, now);
  assert.deepEqual(ranked.map((r) => r.opportunity.id), ["unstop:7"]);
  assert.deepEqual(kindsFor({ ...s, goals: [] }), ["internships", "hackathons"]);
});

test("a saved page is reused without spending credits", async () => {
  const saved = { kind: "internships", search: "", page: 1, lastPage: 1, total: 1, items: [], fetchedAt: new Date(now).toISOString() };
  const cache = { get: async () => saved, set: async () => {} };
  const log = [];
  const page = await fetchUnstop("internships", "", 1, { apiKey: "k", cache, log, now: now + 1000 });
  assert.equal(page, saved);
  assert.equal(log[0].credits, 0);
  assert.match(feedUrl("jobs", "react"), /opportunity=jobs.*searchTerm=react/);
});

test("best match first, sites mix only when the scores are close", async () => {
  const { mixSources } = await import("../lib/match.ts");
  const m = (id, score) => ({ opportunity: { id }, score, reasons: [] });
  const ranked = [m("unstop:1", 90), m("unstop:2", 85), m("unstop:3", 80), m("internshala:1", 75), m("devfolio:a", 10), m("unstop:4", -5), m("wellfound:1", 0)];
  const ids = mixSources(ranked).map((x) => x.opportunity.id);
  // A third Unstop row in a row gives way to a close Internshala one...
  assert.deepEqual(ids.slice(0, 4), ["unstop:1", "unstop:2", "internshala:1", "unstop:3"]);
  // ...but a weak match never jumps above much better ones.
  assert.equal(ids[4], "devfolio:a");
  // Listings that match nothing come last.
  assert.deepEqual(ids.slice(5).sort(), ["unstop:4", "wellfound:1"]);
});

test("the list follows the match % on each card, highest first", async () => {
  const { byPercent, shownPercent } = await import("../lib/match.ts");
  const { matchPercent } = await import("../lib/opportunity-format.ts");
  // The sort uses the same number the card shows.
  for (let score = -60; score <= 120; score += 7) {
    assert.equal(shownPercent({ score }), matchPercent({ score }));
    assert.equal(shownPercent({ score, fit: { percent: 40 } }), matchPercent({ score, fit: { percent: 40 } }));
  }
  const fit = (p) => ({ asked: ["a", "b"], have: [], missing: [], percent: p });
  const m = (id, score, p) => ({ opportunity: { id }, score, reasons: [], fit: fit(p) });
  // A high score with a low % must not sit above a higher %.
  const ranked = [m("unstop:1", 90, 50), m("unstop:2", 80, 100), m("internshala:1", 70, 100), m("unstop:3", 60, 100), m("unstop:4", 55, 100), m("devfolio:a", 30, 75)];
  const out = byPercent(ranked);
  const shown = out.map(matchPercent);
  assert.deepEqual(shown, [...shown].sort((a, b) => b - a));
  assert.equal(out.at(-1).opportunity.id, "unstop:1");
  // Same %: by score, and sites still mix (no 3 Unstop rows in a row).
  assert.deepEqual(out.slice(0, 4).map((x) => x.opportunity.id), ["unstop:2", "internshala:1", "unstop:3", "unstop:4"]);
  const same = [m("unstop:1", 90, 100), m("unstop:2", 85, 100), m("unstop:3", 80, 100), m("wellfound:1", 75, 100)];
  assert.deepEqual(byPercent(same).map((x) => x.opportunity.id), ["unstop:1", "unstop:2", "wellfound:1", "unstop:3"]);
});

test("only skills you really have count: no C++ from studying CS", async () => {
  const { skillFit, scoreOpportunity } = await import("../lib/match.ts");
  const o = { id: "unstop:9", kind: "hackathons", title: "CodeHive Open", org: "Code Hive", roles: [], summary: "", skills: ["C++ Programming Language", "Data Structures and Algorithms", "Software Testing Life Cycle (STLC)", "React"], mode: "online", places: [], deadline: null, pay: null, applicants: null };
  const s = { skills: ["study-cs", "study-ai", "developer", "fullstack", "data"], goals: [], interests: [], city: null, year: null, priority: ["C", "Figma"], projects: [{ name: "Pipline", text: "Pipline: built with React and Supabase" }] };
  const fit = skillFit(o, s);
  assert.deepEqual(fit.have, ["React"]);
  const m = scoreOpportunity(o, s);
  assert.ok(!m.reasons.some((r) => /C\+\+|Testing|Data Structures/.test(r)), m.reasons.join(" / "));
  assert.ok(m.reasons.includes("You used React in Pipline"));
  // Fields are not skills: no "computer science skill" or "data science skill" lines.
  const t = { ...o, title: "Computer Science and Data Science Hackathon" };
  const r = scoreOpportunity(t, { ...s, priority: ["Data Science", "Python"] }).reasons.join(" / ");
  assert.ok(!/science/i.test(r), r);
});

test("a listing with no skill list never outranks real counts", async () => {
  const { byPercent, shownPercent } = await import("../lib/match.ts");
  const guess = { opportunity: { id: "devfolio:x" }, score: 90, reasons: [], fit: { asked: [], have: [], missing: [], percent: null } };
  const real = (id, p) => ({ opportunity: { id }, score: 10, reasons: [], fit: { asked: ["a", "b"], have: [], missing: [], percent: p } });
  assert.equal(shownPercent(guess), 50);
  assert.deepEqual(byPercent([guess, real("unstop:1", 58), real("unstop:2", 50), real("unstop:3", 36)]).map((m) => m.opportunity.id), ["unstop:1", "unstop:2", "devfolio:x", "unstop:3"]);
});

test("your AI interest counts for 'Artificial Intelligence (AI)', soft skills don't count", async () => {
  const { skillFit } = await import("../lib/match.ts");
  const o = { id: "unstop:5", kind: "hackathons", title: "AI CodeStorm", org: "Proton", roles: [], summary: "", skills: ["Artificial Intelligence (AI)", "Machine Learning Concepts", "Python", "Problem Solving", "Natural Language Processing (NLP)"], mode: "online", places: [], deadline: null, pay: null, applicants: null };
  const s = { skills: ["study-cs"], goals: [], interests: ["AI"], city: null, year: null, priority: ["Python", "Java", "NLP"], projects: [] };
  const fit = skillFit(o, s);
  assert.deepEqual(fit.asked.length, 4);
  assert.deepEqual(fit.have, ["Artificial Intelligence (AI)", "Python", "Natural Language Processing (NLP)"]);
  assert.equal(fit.percent, 75);
});

test("search: whole words only, title and skills before description", async () => {
  const { searchMatches } = await import("../lib/match.ts");
  const m = (id, title, extra = {}) => ({ opportunity: { id, title, roles: [], skills: [], org: "X", summary: "", ...extra }, score: 0, reasons: [] });
  const list = [
    m("unstop:1", "Digital Marketing Intern", { summary: "Manage CTR and CTA for ads" }),
    m("unstop:2", "Web Developer", { summary: "We also run a CTF every month" }),
    m("unstop:3", "Capture The Flag", { skills: ["CTF", "Cyber Security"] }),
    m("unstop:4", "CTFd platform admin"),
  ];
  assert.deepEqual(searchMatches(list, "CTF").map((x) => x.opportunity.id), ["unstop:3", "unstop:2"]);
  assert.deepEqual(searchMatches([m("unstop:5", "Artificial Intelligence Hackathon")], "AI").length, 1);
  // Other names and small typos.
  const more = [m("unstop:6", "Capture The Flag 2026"), m("unstop:7", "Cybersecurity Internship"), m("unstop:8", "Python Developer"), m("unstop:9", "Sales Intern")];
  assert.deepEqual(searchMatches(more, "CTF").map((x) => x.opportunity.id), ["unstop:6", "unstop:7"]);
  assert.deepEqual(searchMatches(more, "capture the flag").map((x) => x.opportunity.id), ["unstop:6", "unstop:7"]);
  assert.deepEqual(searchMatches(more, "pyhton").map((x) => x.opportunity.id), ["unstop:8"]);
  assert.deepEqual(searchMatches(more, "CTR").length, 0);
});

test("Devfolio cards get a readable name and their theme", async () => {
  const { tidyListing } = await import("../lib/match.ts");
  const o = tidyListing({ id: "devfolio:hackodisha-6", title: "hackodisha-6.0", org: "Devfolio", roles: ["AI", "Web3"] });
  assert.equal(o.title, "Hackodisha 6.0");
  assert.equal(o.org, "Hackathon · AI, Web3");
});

test("honest match: the share of asked skills you have, and no Interior design for UI designers", () => {
  const base = toOpportunity(raw, "internships");
  const student = { skills: ["design"], goals: ["internship"], interests: [], city: null, year: null, priority: ["React"] };
  const m = scoreOpportunity({ ...base, skills: ["React.js", "Figma", "Node.js", "MongoDB"] }, student, now);
  assert.deepEqual(m.fit.have, ["React.js", "Figma"]);
  assert.deepEqual(m.fit.missing, ["Node.js", "MongoDB"]);
  assert.equal(m.fit.percent, 50);
  const interior = scoreOpportunity({ ...base, title: "Interior Design Intern", roles: [], skills: ["Interior Design", "AutoCAD"] }, student, now);
  assert.equal(interior.fit.have.length, 0);
  assert.ok(!interior.reasons.some((r) => /design/i.test(r)), interior.reasons.join(" | "));
  const ui = scoreOpportunity({ ...base, title: "UI Design Intern", roles: [], skills: ["UI Design", "Figma"] }, student, now);
  assert.ok(ui.score > interior.score + 20);
  assert.equal(scoreOpportunity({ ...base, skills: ["Excel"] }, student, now).fit.percent, null);
});

test("not for me: hides that listing and moves similar ones down, by reason", async () => {
  const { notForMePenalty } = await import("../lib/match.ts");
  const base = toOpportunity(raw, "internships");
  const student = { skills: ["web"], goals: ["internship"], interests: [], city: null, year: null };
  const sales = { ...base, id: "unstop:1", title: "Sales Intern", org: "Big Co", roles: [] };
  const sales2 = { ...base, id: "unstop:2", title: "Inside Sales Intern", org: "Other", roles: [] };
  const web = { ...base, id: "unstop:3", title: "Web Developer Intern", org: "Other", roles: [] };
  const no = [{ id: "unstop:1", reason: "field", title: "Sales Intern", org: "Big Co", places: [] }];
  const ranked = rankOpportunities([sales, sales2, web], { ...student, notForMe: no }, now);
  assert.ok(!ranked.some((m) => m.opportunity.id === "unstop:1"));
  assert.equal(notForMePenalty(sales2, no), 15);
  assert.equal(notForMePenalty(web, no), 0);
  assert.equal(notForMePenalty({ ...web, org: "big co" }, [{ ...no[0], reason: "org" }]), 30);
  assert.equal(notForMePenalty({ ...web, pay: null }, [{ ...no[0], reason: "pay" }]), 10);
});

test("senior jobs sit below student-level ones", async () => {
  const { tooSenior } = await import("../lib/match.ts");
  const base = { id: "wellfound:1", kind: "jobs", org: "X", logo: null, url: "", skills: [], roles: [], pay: null, mode: "online", places: [], deadline: null, applicants: null, eligible: [], updatedAt: null };
  assert.equal(tooSenior({ ...base, title: "Senior Product Engineer", summary: "" }), true);
  assert.equal(tooSenior({ ...base, title: "Frontend Developer", summary: "51–200 people · 5+ years of experience" }), true);
  assert.equal(tooSenior({ ...base, title: "Frontend Developer", summary: "full time · 0 years - 1 years experience" }), false);
  assert.equal(tooSenior({ ...base, kind: "internships", title: "Lead Intern", summary: "" }), false);
});

test("a deadline in another year shows the year", async () => {
  const { deadlineText } = await import("../lib/opportunity-format.ts");
  const at = Date.parse("2026-12-07T12:00:00+05:30");
  assert.match(deadlineText("2027-12-01T00:00:00+05:30", at), /2027/);
  assert.doesNotMatch(deadlineText("2026-12-30T00:00:00+05:30", at), /2026/);
});

test("NCS pay reads as lakh a year", async () => {
  const { ncsPay } = await import("../lib/more-sources.ts");
  assert.equal(ncsPay("₹3.0 - ₹4.5 LPA"), "₹3–4.5 lakh a year");
  assert.equal(ncsPay("₹1.4 - ₹1.4 LPA"), "₹1.4 lakh a year");
});
