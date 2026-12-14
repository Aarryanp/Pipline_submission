import test from "node:test";
import assert from "node:assert/strict";
import { applyFilters, howItRuns, nearYou, openToStudents, stateOf, NO_FILTERS } from "../lib/opp-filter-rules.ts";

const opp = (o) => ({ opportunity: { id: "unstop:1", kind: "hackathons", title: "X", org: "Y", logo: null, url: "", skills: [], roles: [], pay: null, mode: null, places: [], deadline: null, applicants: null, eligible: [], summary: "", updatedAt: null, ...o }, score: 1, reasons: [], fit: null });

test("hybrid is spotted from Internshala places and from words", () => {
  assert.equal(howItRuns({ mode: "in person", places: ["Pune (hybrid)"], title: "", summary: "" }), "hybrid");
  assert.equal(howItRuns({ mode: "online", places: [], title: "", summary: "Round 1 online, grand finale offline at our campus." }), "hybrid");
  assert.equal(howItRuns({ mode: "online", places: [], title: "", summary: "Fully online." }), "online");
});

test("Online and In person also show hybrid ones; Hybrid shows only hybrid", () => {
  const list = [opp({ id: "unstop:1", mode: "online" }), opp({ id: "unstop:2", mode: "in person", places: ["Nagpur"] }), opp({ id: "unstop:3", mode: "online", summary: "Hybrid event" })];
  const ids = (f) => applyFilters(list, { ...NO_FILTERS, ...f }).map((m) => m.opportunity.id);
  assert.deepEqual(ids({ where: "online" }), ["unstop:1", "unstop:3"]);
  assert.deepEqual(ids({ where: "in person" }), ["unstop:2", "unstop:3"]);
  assert.deepEqual(ids({ where: "hybrid" }), ["unstop:3"]);
});

test("place: my city, my state, outside my city (old names count)", () => {
  const o = (places, mode = "in person") => ({ mode, places, title: "", summary: "" });
  assert.equal(stateOf("Nagpur"), "Maharashtra");
  assert.equal(stateOf("Bangalore (hybrid)"), "Karnataka");
  assert.equal(nearYou(o(["Bangalore"]), "city", "Bengaluru"), true);
  assert.equal(nearYou(o(["Pune"]), "city", "Nagpur"), false);
  assert.equal(nearYou(o(["Pune"]), "state", "Nagpur"), true);
  assert.equal(nearYou(o(["Delhi"]), "state", "Nagpur"), false);
  assert.equal(nearYou(o(["Delhi"]), "outside", "Nagpur"), true);
  assert.equal(nearYou(o(["Nagpur"]), "outside", "Nagpur"), false);
  // Online-only ones and ones with no place are left out of place filters.
  assert.equal(nearYou(o([], "online"), "city", "Nagpur"), false);
  assert.equal(nearYou(o(["Nagpur"], "online"), "city", "Nagpur"), false);
  assert.equal(nearYou(o(["Nagpur"]), "city", null), false);
});

test("open to college students, paid, and applied limit", () => {
  assert.equal(openToStudents({ eligible: [] }), true);
  assert.equal(openToStudents({ eligible: ["Engineering Students", "Undergraduate"] }), true);
  assert.equal(openToStudents({ eligible: ["School Students"] }), false);
  assert.equal(openToStudents({ eligible: ["Experienced Professionals"] }), false);
  const list = [opp({ id: "unstop:1", pay: "Unpaid", applicants: 40 }), opp({ id: "unstop:2", pay: "₹5,000 a month", applicants: 900 }), opp({ id: "unstop:3", pay: "Prizes worth ₹10,000" })];
  assert.deepEqual(applyFilters(list, { ...NO_FILTERS, paid: true }).map((m) => m.opportunity.id), ["unstop:2", "unstop:3"]);
  assert.deepEqual(applyFilters(list, { ...NO_FILTERS, maxApplied: 500 }).map((m) => m.opportunity.id), ["unstop:1"]);
});
