import test from "node:test";
import assert from "node:assert/strict";
import { homingoLearn, learnLinks, pipTips, skillGap } from "../lib/pip-tips.ts";

const now = Date.parse("2026-12-05T21:00:00+05:30");
const opp = (id, kind, extra = {}) => ({ id: `unstop:${id}`, kind, title: `T${id}`, org: "Org", logo: null, url: "", skills: [], roles: [], pay: null, mode: "online", places: [], deadline: null, applicants: null, eligible: [], summary: "", updatedAt: null, ...extra });
const student = { skills: ["web"], goals: ["internship"], interests: [], city: null, year: null, priority: ["React"] };

test("Pip's tips: drafts, new hackathons, closing jobs, skills, and nothing already tracked", () => {
  const matches = [
    { opportunity: opp(1, "hackathons", { updatedAt: "2026-12-05T10:00:00+05:30", skills: ["Python", "Figma"] }), score: 60, reasons: [], fit: { asked: ["Python", "Figma"], have: [], missing: ["Python", "Figma"], percent: 75 } },
    { opportunity: opp(2, "hackathons", { updatedAt: "2026-11-20T10:00:00+05:30" }), score: 80, reasons: [], fit: { asked: ["a", "b"], have: [], missing: [], percent: 75 } },
    { opportunity: opp(3, "internships", { deadline: "2026-12-07T23:00:00+05:30", skills: ["Python"] }), score: 70, reasons: [], fit: { asked: ["Python"], have: [], missing: ["Python"], percent: 75 } },
    { opportunity: opp(4, "internships", { deadline: "2026-12-06T23:00:00+05:30", skills: ["Python", "react"] }), score: 90, reasons: [], fit: { asked: ["Python", "react"], have: [], missing: ["Python", "react"], percent: 75 } },
    { opportunity: opp(5, "jobs", { skills: ["Python", "Figma"] }), score: 10, reasons: [], fit: { asked: ["Python", "Figma"], have: [], missing: ["Python", "Figma"], percent: 47 } },
  ];
  const joined = [{ id: "j1", data: opp(9, "hackathons", { skills: ["Python", "React", "Docker"] }), left: 2, next: { label: "Submission", date: "2026-12-08" } }];
  const tips = pipTips({ now, student, matches, tracked: ["unstop:4"], pitchesWaiting: 2, joined });
  const kinds = tips.map((t) => t.kind);
  assert.deepEqual(kinds, ["draft", "event", "new", "closing", "skill", "skill"]);
  assert.match(tips[2].title, /New hackathon: T1/, "only the recently posted one");
  assert.match(tips[3].title, /T3/, "T4 is already saved, so the next closing one");
  assert.match(tips[4].text, /Python and Docker/, "React is already on the profile");
  assert.match(tips[5].title, /Python/, "asked by 4 of the best matches");
  assert.ok(tips.every((t) => t.href.startsWith("/")));
  assert.deepEqual(tips[4].learn, ["Python", "Docker"], "skill tips lead with learning");
  assert.match(tips[5].action, /add to my resume/, "adding is the second choice");
});

test("Pip's tips: learning links are real course-site searches", () => {
  const links = learnLinks("Machine Learning");
  assert.equal(links.length, 3, "Homingo Learn has no machine learning course, so no Homingo link");
  for (const l of links) assert.match(l.url, /^https:\/\/www\.(youtube|freecodecamp|coursera)\.(com|org)\/.*Machine%20Learning/);
});

test("Pip's tips: nothing to say means no tips", () => {
  assert.deepEqual(pipTips({ now, student, matches: [], tracked: [], pitchesWaiting: 0, joined: [] }), []);
});

test("Pip respects notification switches and labels undated matches accurately", () => {
  const matches = [{ opportunity: opp(1, "hackathons"), score: 75, fit: { asked: ["a", "b"], have: [], missing: [], percent: 75 } }, { opportunity: opp(2, "jobs", { updatedAt: new Date(now).toISOString() }), score: 80, fit: { asked: ["a", "b"], have: [], missing: [], percent: 75 } }];
  const input = { now, student, matches, tracked: [], pitchesWaiting: 0, joined: [] };
  assert.deepEqual(pipTips(input).map(t => t.title), ["Matched hackathon: T1", "New job: T2"]);
  assert.deepEqual(pipTips({ ...input, notify: { matches: false } }), []);
  const deadline = { opportunity: opp(9, "internships", { deadline: new Date(now + 86400000).toISOString() }), score: 78, fit: { asked: ["a", "b"], have: [], missing: [], percent: 75 } };
  assert.deepEqual(pipTips({ ...input, matches: [deadline], notify: { matches: false, deadlines: false } }), []);
});

// 8 Dec: "Worth learning: Artificial Intelligence and Problem Solving" showed
// up for every student. Each student must get their own gap.
test("Worth learning: different students get different skills, never soft skills", () => {
  const listing = (i, skills) => ({ opportunity: opp(100 + i, "internships", { title: `L${i}`, skills }), score: 100 - i, reasons: [] });
  const everywhere = ["Problem Solving", "Communication", "Artificial Intelligence"];
  const webList = Array.from({ length: 30 }, (_, i) => listing(i, [...everywhere, "React", i % 2 ? "TypeScript" : "Next.js", "Tailwind CSS"]));
  const designList = Array.from({ length: 30 }, (_, i) => listing(i + 50, [...everywhere, "Figma", "Adobe Illustrator", "Prototyping"]));
  // Both students see the same 60 listings, ranked for them.
  const web = { ...student, priority: ["React"], interests: ["AI"] };
  const designer = { ...student, skills: ["design"], priority: ["Figma"] };
  const a = skillGap(web, [...webList, ...designList]).map((s) => s.name);
  const b = skillGap(designer, [...designList, ...webList]).map((s) => s.name);
  assert.deepEqual(a, ["Tailwind CSS", "Next.js"]);
  assert.deepEqual(b, ["Adobe Illustrator", "Prototyping"]);
  for (const x of [...a, ...b]) assert.ok(!/problem|communication/i.test(x), x);
  assert.ok(!a.includes("Artificial Intelligence"), "AI on the profile counts for Artificial Intelligence");
});

test("Homingo Learn links only for skills it really teaches", () => {
  assert.equal(homingoLearn("Artificial Intelligence")?.url, "https://learn.homingo.co.in/courses/build-ship-ai-agent-mcp-server");
  assert.equal(homingoLearn("LLMs")?.url, "https://learn.homingo.co.in/courses/build-ship-ai-agent-mcp-server");
  assert.equal(homingoLearn("Voice AI")?.url, "https://learn.homingo.co.in/courses/build-real-time-voice-agent");
  assert.equal(homingoLearn("Figma"), null);
  assert.equal(homingoLearn("Real estate agent"), null);
  assert.equal(homingoLearn("Email"), null, "no match inside words");
  const links = learnLinks("Generative AI");
  assert.equal(links.length, 4);
  assert.match(links[0].label, /Homingo Learn/, "Homingo first");
});
