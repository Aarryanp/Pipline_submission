// The Find businesses progress bar (app/(app)/search/progress.ts): it moves
// forward through the stages and its time estimate makes sense.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findFraction, runProgress, timeLeftText } from "../app/(app)/search/progress.ts";

const form = { offers: ["websites"], sector: "Health", city: "Nagpur", count: 6 };
const t0 = 1_000_000;

test("finding: steps from the server push the bar forward", () => {
  assert.ok(findFraction(["Starting the agent"], 0) < 0.05);
  assert.ok(findFraction(["Starting the agent", "Picking your businesses and saving them for you"], 5) >= 0.9);
  const p = runProgress({ running: true, leads: null, finding: { steps: ["Starting the agent"], startedAt: t0 }, form }, t0 + 10_000, 2);
  assert.equal(p.stage, "find");
  assert.ok(p.percent > 0 && p.percent < 20);
  assert.ok(p.secondsLeft > 60, "6 businesses still to check");
});

test("checking: done businesses count, and real check times drive the estimate", () => {
  const lead = (status, start, end) => ({ id: String(Math.random()), name: "x", website: null, status, steps: [], startedAt: start, endedAt: end });
  const leads = [lead("done", t0, t0 + 30_000), lead("done", t0, t0 + 30_000), lead("running", t0 + 30_000), lead("waiting")];
  const p = runProgress({ running: true, leads, finding: null, form, findSecs: 40 }, t0 + 40_000, 2);
  assert.equal(p.stage, "check");
  assert.equal(p.checked, 2);
  assert.ok(p.percent > 55 && p.percent < 99);
  assert.ok(p.secondsLeft > 10 && p.secondsLeft < 60, `got ${p.secondsLeft}`);
});

test("finished run is 100%", () => {
  const p = runProgress({ running: false, leads: [], finding: null, form }, t0, 2);
  assert.equal(p.percent, 100);
});

test("time left reads like a person wrote it", () => {
  assert.equal(timeLeftText(5), "Almost done");
  assert.equal(timeLeftText(40), "Under a minute left");
  assert.equal(timeLeftText(185), "About 3 min left");
});
