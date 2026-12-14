import test from "node:test";
import assert from "node:assert/strict";
import { icsFile, dayCode, googleLink } from "../lib/ics.ts";

test("calendar file: all-day event on the India date, reminder a day before, text escaped", () => {
  assert.equal(dayCode("2026-12-20"), "20261220");
  assert.equal(dayCode("2026-12-19T20:00:00Z"), "20261220"); // 1:30 AM on the 20th in India
  assert.equal(dayCode("soon"), null);
  const f = icsFile([{ uid: "unstop:1", title: "Apply: Web, UI; intern", date: "2026-12-31", url: "https://unstop.com/x" }, { uid: "x", title: "bad", date: "nope" }], new Date("2026-12-07T10:00:00Z"));
  assert.match(f, /^BEGIN:VCALENDAR\r\n/);
  assert.match(f, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
  assert.match(f, /SUMMARY:Apply: Web\\, UI\; intern/);
  assert.match(f, /TRIGGER:-P1D/);
  assert.equal((f.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  assert.ok(f.split("\r\n").every((l) => l.length <= 75));
  assert.match(googleLink({ uid: "a", title: "T", date: "2026-12-31" }), /dates=20261231%2F20270101/);
});
