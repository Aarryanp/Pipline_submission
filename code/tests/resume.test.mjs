import test from "node:test";
import assert from "node:assert/strict";
import { atsChecks, cleanResume, prioritySkills } from "../lib/resume.ts";
import { scoreOpportunity } from "../lib/match.ts";
import { parseCheck } from "../lib/company-check.ts";

const now = Date.parse("2026-12-03T12:00:00+05:30");
const listing = (title, skills) => ({
  id: `unstop:${title}`, kind: "internships", title, org: "Acme", logo: null, url: "https://unstop.com/x", roles: [], skills,
  pay: null, mode: "online", places: [], deadline: null, applicants: null, summary: "", eligible: [],
});

test("ATS check catches a resume with no contact details and vague points", () => {
  const r = cleanResume({
    summary: "Student.",
    skills: [{ name: "React" }],
    projects: [{ name: "Site", points: ["Responsible for the website"] }],
  });
  const failed = atsChecks(r, "Asha").filter((c) => !c.ok).map((c) => c.label);
  assert.ok(failed.includes("Name, email and phone at the top"));
  assert.ok(failed.includes("Every point starts with an action word"));
  assert.ok(failed.includes("At least one point has a number"));
  assert.ok(failed.includes("At least 6 skills, most important first"));
});

test("the student's #1 skill outranks their #8 skill when matching", () => {
  const student = { skills: [], goals: [], interests: [], city: null, year: null, priority: ["Figma", "A", "B", "C", "D", "E", "F", "Python"] };
  const top = scoreOpportunity(listing("Design intern", ["Figma"]), student, now);
  const low = scoreOpportunity(listing("Data intern", ["Python"]), student, now);
  assert.ok(top.score > low.score);
  assert.ok(top.reasons.some((x) => /one of your top skills/.test(x)));
});

test("skill order: top first, then good, then learning, keeping the student's order", () => {
  const r = cleanResume({ skills: [{ name: "CSS", level: "good" }, { name: "Go", level: "learning" }, { name: "React", level: "top" }, { name: "react", level: "top" }, { name: "" }] });
  assert.equal(r.skills.length, 3); // the duplicate and the empty one are dropped
  assert.deepEqual(prioritySkills(r), ["React", "CSS", "Go"]);
});

test("company check: blanks become empty, and any reported problem means a warning", () => {
  const c = parseCheck("Acme", { website: "NOT_FOUND", what_they_do: "Builds apps", verdict: "real", warnings: ["Asks interns to pay a fee"] }, ["https://a.example", 5]);
  assert.equal(c.website, null);
  assert.equal(c.whatTheyDo, "Builds apps");
  assert.equal(c.verdict, "warning");
  assert.deepEqual(c.sources, ["https://a.example"]);
});
