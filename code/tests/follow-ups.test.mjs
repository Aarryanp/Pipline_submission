import test from "node:test";
import assert from "node:assert/strict";
import { followUpState, followUpDraft } from "../lib/follow-ups.ts";
import { checkEmail, SHORT_LIMITS, emailPasses } from "../lib/pitch-rules.ts";

const day = 86_400_000;
const sent = Date.parse("2026-12-01T10:00:00Z");
const at = (d) => new Date(sent + d * day).toISOString();

test("follow-ups: due 4 days after the last email, never after a reply, at most 2", () => {
  const first = [{ kind: "first", at: at(0) }];
  assert.equal(followUpState("sent", first, false, sent + 3 * day).state, "waiting");
  const due = followUpState("opened", first, false, sent + 4 * day);
  assert.equal(due.state, "due");
  assert.equal(due.kind, "followup_1");
  const second = followUpState("sent", [...first, { kind: "followup_1", at: at(4) }], false, sent + 8 * day);
  assert.equal(second.kind, "followup_2");
  assert.equal(followUpState("sent", [...first, { kind: "followup_1", at: at(4) }], false, sent + 7 * day).state, "waiting");
  assert.deepEqual(followUpState("sent", [...first, { kind: "followup_1", at: at(4) }, { kind: "followup_2", at: at(8) }], false, sent + 20 * day), { state: "done", reason: "max" });
  assert.equal(followUpState("sent", [...first, { kind: "reply", at: at(1) }], false, sent + 9 * day).state, "replied");
  assert.equal(followUpState("declined", first, false, sent + 9 * day).state, "done");
  assert.deepEqual(followUpState("sent", first, true, sent + 9 * day), { state: "done", reason: "stopped" });
  assert.equal(followUpState("draft", [], false, sent).state, "none");
});

test("follow-ups: both drafts pass the email rules (short limits, easy no, no banned words)", () => {
  for (const kind of ["followup_1", "followup_2"]) {
    const d = followUpDraft({ kind, firstSubject: "A quick idea for Sunrise Dental's website", contactName: "Dr. Joshi", companyName: "Sunrise Dental", studentName: "Aarav Shah", problem: "Slow on phones", evidence: "speed score 28/100; about 9 seconds" });
    assert.ok(emailPasses(d.body, SHORT_LIMITS), JSON.stringify(checkEmail(d.body, SHORT_LIMITS)));
    assert.match(d.subject, /^Re: /);
    assert.match(d.body, /^Hi Dr. Joshi,/);
  }
  const d = followUpDraft({ kind: "followup_1", firstSubject: "Re: hi", contactName: null, companyName: "X", studentName: null, problem: "Hard to contact", evidence: "No contact form" });
  assert.equal(d.subject, "Re: hi");
  assert.match(d.body, /^Hi there,/);
  assert.match(d.body, /hard to contact/);
});
