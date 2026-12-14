// Setup (onboarding): the wider list of professions and the one-line bio ideas.
// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { bioIdeas, professionFor, professionLabel } from "../lib/profile-options.ts";
import { scoreOpportunity, searchWordsFor } from "../lib/match.ts";

const student = (skills) => ({ skills, goals: [], interests: [], city: null, year: null });
const listing = (title, skills = []) => ({ id: "unstop:1", kind: "internships", title, org: "Acme", roles: [], skills, summary: "", mode: "online", places: [], deadline: null, pay: null, applicants: null, url: "https://unstop.com/x" });

test("a new profession like Backend matches listings that ask for it", () => {
  const m = scoreOpportunity(listing("Backend Developer Intern", ["Node.js"]), student(["backend"]));
  assert.ok(m.score >= 30, String(m.score)); // ranked up, but "backend" is a field, not a skill line
  assert.ok(!m.reasons.some((r) => /your backend skill/i.test(r)), m.reasons.join(" | "));
});

test("a profession the student typed is matched and searched as their own words", () => {
  const m = scoreOpportunity(listing("Nursing Assistant Internship"), student(["Nursing"]));
  assert.ok(m.score >= 30);
  assert.deepEqual(searchWordsFor(student(["Nursing"])), ["nursing"]);
  assert.equal(professionLabel("Nursing"), "Nursing");
  assert.equal(professionFor("fullstack").label, "Full stack");
});

test("bio ideas use only what the student told us, and stay short", () => {
  const ideas = bioIdeas({ professions: ["fullstack"], year: "3rd year", city: "Nagpur", goals: ["internship", "freelance"], interests: ["AI", "Fintech"] });
  assert.equal(ideas[0], "3rd year student in Nagpur. I build web apps end to end.");
  assert.equal(ideas[1], "Full stack developer from Nagpur, looking for an internship or freelance work.");
  assert.equal(ideas[2], "I build web apps end to end, and I'm into AI and Fintech.");
  assert.ok(ideas.every((s) => s.length <= 160));
  assert.deepEqual(bioIdeas({ professions: [], year: "", city: "", goals: [], interests: [] }), []);
});
