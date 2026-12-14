import test from "node:test";
import assert from "node:assert/strict";
import { pickFrames } from "../lib/frames.ts";

const img = (x) => `data:image/jpeg;base64,${x}`;

test("loading frames: same-looking frames collapse, at most 6, first and last kept", () => {
  const items = [0, 300, 600, 900, 1200].map((t, i) => ({ timing: t, data: img(i < 4 ? "blank" : "page") }));
  assert.deepEqual(pickFrames(items).map((f) => f.ms), [0, 1200]);
  const many = Array.from({ length: 10 }, (_, i) => ({ timing: i * 500, data: img(String(i)) }));
  const picked = pickFrames(many);
  assert.equal(picked.length, 6);
  assert.equal(picked[0].ms, 0);
  assert.equal(picked.at(-1).ms, 4500);
  assert.deepEqual(pickFrames([{ timing: 1, data: "not an image" }]), []);
});
