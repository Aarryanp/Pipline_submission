import test from "node:test";
import assert from "node:assert/strict";
import { needsYou } from "../lib/needs-you.ts";

const now = Date.parse("2026-12-04T09:00:00+05:30");
const lead = (key, stage, pitchId) => ({ key, companyName: key, sector: null, city: null, website: null, stage, pitchId, topProblem: null, skipReason: null });
const saved = (id, deadline, status = "saved") => ({ id, ref: `unstop:${id}`, status, note: null, updated_at: "", data: { title: id, org: "Org", logo: null, deadline } });

test("Needs you: drafts and deadlines in one list, most urgent first", () => {
  const items = needsYou(
    [lead("draft", "needs_approval", "p1"), lead("sent", "sent", "p2"), lead("nopitch", "needs_approval", null)],
    [saved("in5", "2026-12-09T09:00:00+05:30"), saved("tomorrow", "2026-12-05T09:00:00+05:30"), saved("far", "2026-12-30T09:00:00+05:30"), saved("past", "2026-12-01T09:00:00+05:30"), saved("applied", "2026-12-05T09:00:00+05:30", "applied")],
    now,
  );
  assert.deepEqual(items.map((i) => i.title), ["draft", "tomorrow", "in5"]);
  assert.deepEqual(items.map((i) => i.group), ["Today", "Today", "This week"]);
  assert.equal(items[0].action, "Review");
  assert.equal(items[1].action, "Apply");
});
