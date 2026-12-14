// A made-up hackathon, shown on Joined when nobody is signed in (or nothing
// is joined yet), so a visitor can see what Brief2Proof does. The event,
// team and submission are invented and the screen says "Example".
// tests/brief2proof.test.mjs checks that every quote here is really in the
// example brief or submission, the same rule live answers must pass.
import type { Opportunity } from "./unstop";
import type { Kit } from "./brief2proof";

export const sampleKitOpportunity: Opportunity = {
  id: "unstop:example-build-sprint",
  kind: "hackathons",
  title: "Campus Build Sprint (example)",
  org: "Example College Tech Club",
  logo: null,
  url: "https://unstop.com/hackathons",
  skills: ["Web development", "UI/UX Design", "AI"],
  roles: [],
  pay: "Prizes worth ₹30,000",
  mode: "online",
  places: [],
  deadline: "2026-12-18T23:59:00+05:30",
  applicants: 212,
  eligible: ["Undergraduate"],
  summary: "A 10-day online build sprint: make a working web app that helps students on campus.",
  updatedAt: null,
};

export const sampleBrief = `Campus Build Sprint 2026
Build a working web app that solves a real problem for students on your campus.
Teams of 2 to 4 members. Every member must be a current undergraduate student.
Submission (by 18 December 2026, 11:59 PM IST):
- A public GitHub repository with a README that explains how to run the project.
- A live link to the deployed app that judges can open without signing up.
- A demo video of at most 3 minutes, uploaded to YouTube or Google Drive.
- A short pitch deck (maximum 8 slides) as a PDF.
Rules: All code must be written during the sprint. Open-source libraries are allowed and must be listed in the README.
Judging: Usefulness to students (30%), working product (30%), design and ease of use (20%), presentation (20%).
Round 2 (online demo to judges) on 21 December 2026 for the top 15 teams.`;

export const sampleSubmission = `# CanteenQ
Order from the campus canteen before class ends and skip the queue.
## How to run
1. npm install
2. npm run dev
Live app: https://canteenq.example.app (no sign-up needed, tap "Try as guest").
## Built with
Next.js, Supabase, Tailwind CSS (open-source, MIT licence).
## Demo
Demo video (4 min 20 s): https://youtu.be/example
## Team
Riya (design), Kabir (backend), Asha (frontend).`;

export const sampleKit: Kit = {
  v: 1,
  token: "example",
  sources: [
    { kind: "example", label: "Example brief", url: null },
  ],
  brief: sampleBrief,
  summary: "Build a working web app that solves a real problem for students on campus, in a team of 2 to 4.",
  requirements: [
    { id: "r1", text: "Public GitHub repository with a README on how to run it", kind: "deliverable", quote: "A public GitHub repository with a README that explains how to run the project.", owner: "m2", done: true, added: "brief" },
    { id: "r2", text: "Live link judges can open without signing up", kind: "deliverable", quote: "A live link to the deployed app that judges can open without signing up.", owner: "m3", done: true, added: "brief" },
    { id: "r3", text: "Demo video of at most 3 minutes", kind: "deliverable", quote: "A demo video of at most 3 minutes", owner: "m1", done: false, added: "brief" },
    { id: "r4", text: "Pitch deck of at most 8 slides, as a PDF", kind: "deliverable", quote: "A short pitch deck (maximum 8 slides) as a PDF.", owner: "m1", done: false, added: "brief" },
    { id: "r5", text: "Team of 2 to 4 current undergraduates", kind: "rule", quote: "Teams of 2 to 4 members. Every member must be a current undergraduate student.", owner: null, done: true, added: "brief" },
    { id: "r6", text: "Open-source libraries listed in the README", kind: "rule", quote: "Open-source libraries are allowed and must be listed in the README.", owner: "m2", done: false, added: "brief" },
    { id: "r7", text: "Judged on usefulness, working product, design and presentation", kind: "judging", quote: "Judging: Usefulness to students (30%), working product (30%), design and ease of use (20%), presentation (20%).", owner: null, done: false, added: "brief" },
  ],
  dates: [
    { label: "Submission deadline", date: "2026-12-18" },
    { label: "Round 2: online demo to judges", date: "2026-12-21" },
  ],
  members: [
    { id: "m1", name: "Riya", email: "", role: "Design" },
    { id: "m2", name: "Kabir", email: "", role: "Backend" },
    { id: "m3", name: "Asha", email: "", role: "Frontend" },
  ],
  check: {
    at: "2026-12-05T10:30:00+05:30",
    sources: [{ label: "GitHub README", url: "https://github.com/example/canteenq" }],
    results: [
      { reqId: "r1", verdict: "shown", quote: "## How to run", source: "GitHub README", note: "The README has steps to install and run it." },
      { reqId: "r2", verdict: "shown", quote: "no sign-up needed, tap \"Try as guest\"", source: "GitHub README", note: "The live link opens as a guest." },
      { reqId: "r3", verdict: "conflicts", quote: "Demo video (4 min 20 s)", source: "GitHub README", note: "The video is 4 min 20 s; the brief allows at most 3 minutes. Cut it down." },
      { reqId: "r4", verdict: "missing", quote: "", source: "", note: "No pitch deck is linked. Add the PDF to the repo or the submission form." },
      { reqId: "r5", verdict: "unsure", quote: "Riya (design), Kabir (backend), Asha (frontend).", source: "GitHub README", note: "Three members are named, but the README can't show they're undergraduates." },
      { reqId: "r6", verdict: "shown", quote: "Next.js, Supabase, Tailwind CSS (open-source, MIT licence).", source: "GitHub README", note: "Libraries are listed under Built with." },
      { reqId: "r7", verdict: "unsure", quote: "", source: "", note: "This is how judges score; the submission can't show it on its own." },
    ],
  },
  readAt: "2026-12-05T10:00:00+05:30",
};
