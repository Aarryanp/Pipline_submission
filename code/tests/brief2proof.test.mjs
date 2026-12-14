import test from "node:test";
import assert from "node:assert/strict";
import { quoteFound, cleanBrief, cleanCheck, applyKitChange, progress, safeLink, nextDate } from "../lib/brief2proof.ts";
import { sampleKit, sampleBrief, sampleSubmission } from "../lib/sample-kit.ts";
import { cleanReply, greeting, wav } from "../lib/pip.ts";

test("quotes must really be in the text, allowing tidied spacing and markdown", () => {
  assert.ok(quoteFound("Teams of 2 to 4 members.", sampleBrief));
  assert.ok(quoteFound("teams of 2  to 4 MEMBERS", sampleBrief));
  assert.ok(quoteFound("A public GitHub repository ... explains how to run the project", sampleBrief));
  assert.ok(!quoteFound("Teams of up to 6 members", sampleBrief));
  assert.ok(!quoteFound("short", sampleBrief), "too short to count as proof");
});

test("the example kit follows its own rule: every quote is in the brief or the submission", () => {
  for (const r of sampleKit.requirements) assert.ok(quoteFound(r.quote, sampleBrief), r.id);
  for (const c of sampleKit.check.results) if (c.quote) assert.ok(quoteFound(c.quote, sampleSubmission), c.reqId);
});

test("reading a brief drops requirements the brief doesn't say, and repeats", () => {
  const raw = {
    summary: "Build a web app.",
    requirements: [
      { text: "Public GitHub repo with README", kind: "deliverable", quote: "A public GitHub repository with a README" },
      { text: "Public GitHub repo with README", kind: "deliverable", quote: "A public GitHub repository with a README" },
      { text: "Must use Firebase", kind: "rule", quote: "All projects must use Firebase" },
      { text: "Demo video", kind: "weird", quote: "A demo video of at most 3 minutes" },
    ],
    dates: [{ label: "Deadline", date: "2026-12-18" }, { label: "Guess", date: "sometime soon" }],
  };
  const out = cleanBrief(raw, sampleBrief);
  assert.equal(out.requirements.length, 2);
  assert.equal(out.dropped, 1);
  assert.deepEqual(out.requirements.map((r) => r.id), ["r1", "r2"]);
  assert.equal(out.requirements[1].kind, "deliverable", "unknown kinds become deliverables");
  assert.deepEqual(out.dates, [{ label: "Deadline", date: "2026-12-18" }]);
});

test("a check can't say 'shown' without a real quote; skipped requirements come back as not sure", () => {
  const reqs = sampleKit.requirements.slice(0, 3);
  const evidence = [{ label: "README", url: null, text: sampleSubmission }];
  const out = cleanCheck(
    {
      results: [
        { reqId: "r1", verdict: "shown", quote: "## How to run", source: "README", note: "ok" },
        { reqId: "r2", verdict: "shown", quote: "Judges can log in with demo@demo.com", source: "README", note: "made up" },
        { reqId: "zz", verdict: "shown", quote: "x", source: "", note: "" },
      ],
    },
    reqs,
    evidence,
  );
  assert.equal(out.length, 3);
  assert.equal(out[0].verdict, "shown");
  assert.equal(out[1].verdict, "unsure");
  assert.equal(out[1].quote, "");
  assert.equal(out[2].verdict, "unsure");
});

test("kit changes follow the rules and never change the kit they were given", () => {
  const before = JSON.stringify(sampleKit);
  const added = applyKitChange(sampleKit, { kind: "add_member", name: "Dev", role: "Video" });
  assert.ok(added.ok);
  assert.equal(added.kit.members.at(-1).id, "m4");
  assert.ok(!applyKitChange(sampleKit, { kind: "add_member", name: "riya" }).ok, "no duplicate names");
  assert.ok(!applyKitChange(sampleKit, { kind: "assign", id: "r1", memberId: "m9" }).ok, "only team members");
  assert.ok(applyKitChange(sampleKit, { kind: "assign", id: "r1", memberId: "me" }).ok, "the student is always on the team");
  const removed = applyKitChange(sampleKit, { kind: "remove_member", id: "m1" });
  assert.ok(removed.ok && removed.kit.requirements.every((r) => r.owner !== "m1"), "their requirements are freed");
  const gone = applyKitChange(sampleKit, { kind: "remove_requirement", id: "r4" });
  assert.ok(gone.ok && !gone.kit.check.results.some((c) => c.reqId === "r4"));
  assert.equal(JSON.stringify(sampleKit), before);
});

test("dashboard numbers and the next date", () => {
  const p = progress(sampleKit);
  assert.deepEqual([p.total, p.done, p.shown, p.missing, p.conflicts, p.unsure], [7, 3, 3, 1, 1, 2]);
  const now = Date.parse("2026-12-19T10:00:00+05:30");
  assert.equal(nextDate(sampleKit.dates, null, now)?.label, "Round 2: online demo to judges");
  assert.equal(safeLink("github.com/x/y"), "https://github.com/x/y");
  assert.equal(safeLink("javascript:alert(1)"), null);
});

test("Pip only suggests changes that fit the open event", () => {
  const facts = { name: "Asha Rao", signedIn: true, skills: [], interests: [], screen: "/joined/example", saved: 0, applied: 0, interviews: 0, pitchesWaiting: 0, joined: [], open: { id: "example", title: "Sprint", kit: sampleKit } };
  const out = cleanReply(
    {
      heard: "",
      reply: "Done!",
      tone: "giddy",
      go: "/admin",
      changes: [
        { kind: "assign", reqId: "r4", member: "m2" },
        { kind: "assign", reqId: "r4", member: "m99" },
        { kind: "set_done", reqId: "r1", done: true },
        { kind: "add_member", text: "Riya" },
        { kind: "add_member", text: "Dev", role: "Video" },
        { kind: "delete_everything" },
      ],
    },
    facts,
  );
  assert.equal(out.tone, "cheerful");
  assert.equal(out.go, null);
  assert.deepEqual(out.suggestions.map((s) => s.change.kind), ["assign", "add_member"], "r1 is already done, Riya is already on the team");
  assert.equal(cleanReply({ changes: [{ kind: "add_requirement", text: "x" }] }, { ...facts, open: null }).suggestions.length, 0, "no changes away from an event");
  assert.match(greeting(facts), /left on Sprint/);
  assert.equal(wav(new Uint8Array(10), 24000).length, 54);
});

test("Pip actions: only ids from the facts, each turned into a button label", async () => {
  const { cleanAction, cleanReply } = await import("../lib/pip.ts");
  const f = {
    name: "Riya", signedIn: true, skills: [], interests: [], screen: "/home", saved: 0, applied: 0, interviews: 0, pitchesWaiting: 1, joined: [], open: null,
    matches: [{ id: "unstop:9", title: "UI Intern", org: "Acme", kind: "internships", percent: 60, missing: ["Figma"], deadline: null }],
    drafts: [{ id: "p1", company: "Sunrise Dental", followUp: true }],
  };
  assert.deepEqual(cleanAction({ kind: "save_listing", ref: "unstop:9" }, f), { kind: "save_listing", ref: "unstop:9", label: "Save “UI Intern”" });
  assert.equal(cleanAction({ kind: "save_listing", ref: "unstop:made-up" }, f), null);
  assert.equal(cleanAction({ kind: "open_draft", ref: "p1" }, f).label, "Open the email to Sunrise Dental");
  assert.equal(cleanAction({ kind: "find_businesses", ref: "" }, f).ref, "");
  assert.equal(cleanAction({ kind: "delete_everything", ref: "p1" }, f), null);
  // "Add Python and Docker to my profile" (8 Dec): a card that adds them to the resume.
  assert.deepEqual(cleanAction({ kind: "add_skills", ref: "Python, Docker, Data Structures and Algorithms" }, f), { kind: "add_skills", ref: "Python, Docker, Data Structures and Algorithms", label: "Add Python, Docker and Data Structures and Algorithms to my resume" });
  assert.equal(cleanAction({ kind: "add_skills", ref: "" }, f), null);
  assert.equal(cleanAction({ kind: "add_skills", ref: "Python" }, { ...f, signedIn: false }), null);
  assert.equal(cleanReply({ reply: "Hi", tone: "cheerful", go: "", action: { kind: "", ref: "" } }, f).action, null);
});
