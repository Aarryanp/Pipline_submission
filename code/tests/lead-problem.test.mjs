import test from "node:test";
import assert from "node:assert/strict";
import { leadFinding, mentionsLead } from "../lib/lead-problem.ts";
import { greeting } from "../lib/follow-ups.ts";

const broken = { problem: "Broken links", evidence: "5 of the 25 links on your home page lead to an error page", source: "Olostep", hard: true };
const slow = { problem: "Slow on phones", evidence: "Mobile speed score 44/100; the main content takes about 4.1 seconds to show; the page downloads 3.9 MB", source: "PageSpeed", hard: true };

test("the main problem is the first measured one", () => {
  assert.equal(leadFinding([{ ...slow, hard: false }, broken, slow]), broken);
});

test("an email about speed doesn't count for a broken-links lead", () => {
  const speedOnly = "Hi Sapna,\nGoogle's phone speed test scores the site 44 out of 100, taking about 4 seconds to show.";
  assert.equal(mentionsLead(speedOnly, broken), false);
  assert.equal(mentionsLead("Hi Sapna,\n5 of the 25 links on your home page lead to an error page.", broken), true);
  assert.equal(mentionsLead(speedOnly, slow), true);
});

test("greeting uses the first name only", () => {
  assert.equal(greeting("Sapna Sharma"), "Hi Sapna,");
  assert.equal(greeting("Dr Anil Joshi"), "Hi Dr. Anil Joshi,");
});
