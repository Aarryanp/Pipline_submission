// Pip, Pipline's assistant (5 Dec). A small friendly helper that floats
// on every screen. You type or talk to it; it answers in a short spoken-style
// reply, can point you to the right screen, and on a joined event it can
// suggest changes to the checklist or team. It never changes anything
// itself: each suggestion comes back as a card, and only what the student
// approves is saved (through the same rules as the Joined screen).
//
// Only type imports, so tests can run this file directly.
import type { Kit, KitChange } from "./brief2proof";
import type { DemoScreen } from "../components/pip/tour-demo";

export const PIP = "Pip";
export const TONES = ["cheerful", "excited", "gentle", "encouraging", "thoughtful", "sorry"] as const;
export type Tone = (typeof TONES)[number];

// Screens Pip can send you to, with what each is for.
export const PLACES = {
  "/home": "Home: what to do next",
  "/pipeline": "Clients: businesses the agent found and email drafts to approve",
  "/search": "Find businesses: start a new agent run",
  "/opportunities": "Opportunities: browse internships, jobs, hackathons and competitions",
  "/opportunities?k=hackathons": "Hackathons",
  "/tracker": "My applications: where each application stands",
  "/joined": "Joined: hackathons you joined, with their checklists",
  "/profile": "Profile: skills, interests and resume",
} as const;
export type Place = keyof typeof PLACES;

export type Turn = { who: "you" | "pip"; text: string };

export type PipFacts = {
  name: string | null;
  signedIn: boolean;
  skills: string[];
  interests: string[];
  screen: string; // the path the student is on
  saved: number;
  applied: number;
  interviews: number;
  pitchesWaiting: number;
  joined: { id: string; title: string; done: number; total: number; next: string | null }[];
  open: { id: string; title: string; kit: Kit } | null; // the joined event on screen, if any
  tips?: string[]; // Pip's current tips (lib/pip-tips.ts), so it can talk about them
  // 7 Dec: more of the student's real situation, so answers are about them.
  matches?: PipListing[]; // their best matches today
  listing?: PipListing | null; // the listing open on screen
  drafts?: { id: string; company: string; followUp: boolean }[]; // emails waiting for Approve
  resumeSkills?: string[];
};

export type PipListing = { id: string; title: string; org: string; kind: string; percent: number; missing: string[]; deadline: string | null };

// Things Pip can offer to do (7 Dec). Pip only proposes one; it happens when
// the student presses the button on its card.
export const ACTIONS = ["save_listing", "open_draft", "find_businesses", "write_note", "add_skills"] as const;
export type PipAction = { kind: (typeof ACTIONS)[number]; ref: string; label: string };

// What a card shows, plus the change to save if approved.
export type Suggestion = { label: string; change: KitChange };

const MOODS: Record<Tone, string> = {
  cheerful: "bright, warm and smiley, with a little bounce",
  excited: "delighted and bubbly, like sharing good news",
  gentle: "soft, kind and calm",
  encouraging: "warm and upbeat, cheering them on",
  thoughtful: "curious and friendly, a touch slower",
  sorry: "softly apologetic but still friendly",
};
// One short line, because speech models read long directions out loud.
// Pip's voices, the same three as Handoff's Pip. A short hello for each is
// recorded in public/pip/ so trying a voice plays at once.
export const VOICES = [
  { name: "Puck", note: "Upbeat and playful" },
  { name: "Laomedeia", note: "Bright and cheery" },
  { name: "Achernar", note: "Soft and gentle" },
] as const;
export type VoiceName = (typeof VOICES)[number]["name"];
export const DEFAULT_VOICE: VoiceName = "Puck";
export const isVoice = (v: string): v is VoiceName => VOICES.some((x) => x.name === v);

// Sent as a system instruction (lib/pip-server.ts), never as part of the
// spoken text, so the model can't read it out.
export const voiceStyle = (tone: Tone) => `Say in a cute, youthful, playful voice, ${MOODS[tone] ?? MOODS.cheerful}`;
export const VOICE_VERSION = "v3"; // bump when the voice style changes, so old clips aren't reused

function factsText(f: PipFacts): string {
  const lines = [
    `Student: ${f.name ?? (f.signedIn ? "signed in, no name yet" : "a visitor who isn't signed in")}`,
    f.skills.length ? `Skills: ${f.skills.join(", ")}` : "",
    f.interests.length ? `Interests: ${f.interests.join(", ")}` : "",
    `On screen: ${f.screen}`,
    `Applications: ${f.saved} saved, ${f.applied} applied, ${f.interviews} at interview`,
    `Client emails waiting for approval: ${f.pitchesWaiting}`,
    f.joined.length
      ? `Joined events:\n${f.joined.map((j) => `- ${j.title}: ${j.done} of ${j.total} requirements done${j.next ? `, next date ${j.next}` : ""}`).join("\n")}`
      : "Joined events: none",
  ];
  const listingLine = (l: PipListing) =>
    `- [${l.id}] ${l.title} at ${l.org} (${l.kind}), ${l.percent}% match${l.missing.length ? `, missing: ${l.missing.slice(0, 4).join(", ")}` : ""}${l.deadline ? `, closes ${l.deadline.slice(0, 10)}` : ""}`;
  if (f.resumeSkills?.length) lines.push(`Resume skills (most wanted first): ${f.resumeSkills.slice(0, 12).join(", ")}`);
  if (f.listing) lines.push(`LISTING OPEN ON SCREEN:\n${listingLine(f.listing)}`);
  if (f.matches?.length) lines.push(`Best matches today (id in brackets):\n${f.matches.map(listingLine).join("\n")}`);
  if (f.drafts?.length) lines.push(`Emails waiting for approval (id in brackets):\n${f.drafts.map((d) => `- [${d.id}] ${d.company}${d.followUp ? " (a follow-up)" : ""}`).join("\n")}`);
  if (f.tips?.length) lines.push(`Tips you could mention if they fit the question:\n${f.tips.map((t) => `- ${t}`).join("\n")}`);
  if (f.open) {
    const k = f.open.kit;
    const people = [{ id: "me", name: f.name?.split(" ")[0] ?? "the student" }, ...k.members];
    const who = (id: string | null) => people.find((p) => p.id === id)?.name ?? "nobody";
    const verdict = new Map((k.check?.results ?? []).map((c) => [c.reqId, c]));
    lines.push(
      `OPEN EVENT: ${f.open.title}`,
      k.summary ? `What to build: ${k.summary}` : "",
      `Team (id: name): ${people.map((p) => `${p.id}: ${p.name}`).join(", ")}`,
      `Requirements (id: text [done?, owner, last check]):\n${k.requirements
        .map((r) => {
          const v = verdict.get(r.id);
          return `${r.id}: ${r.text} [${r.done ? "done" : "not done"}, ${who(r.owner)}${v ? `, check: ${v.verdict}${v.note ? ` (${v.note})` : ""}` : ""}]`;
        })
        .join("\n") || "(none)"}`,
      k.dates.length ? `Dates: ${k.dates.map((d) => `${d.label} ${d.date}`).join("; ")}` : "",
    );
  }
  return lines.filter(Boolean).join("\n");
}

export function pipPrompt(f: PipFacts, history: Turn[], today: string, typed: string | null): string {
  return `You are ${PIP}, the small, cheerful assistant inside Pipline, an app that helps students win work: it finds businesses that need a website fix and drafts emails the student approves (Clients), ranks internships, jobs, hackathons and competitions from Unstop (Opportunities), and for hackathons they join, reads the brief into a checklist, tracks the team and checks their entry against the brief (Joined, also called Brief2Proof).

Talk like a warm, sharp friend: plain words, no jargon, one to three short spoken-style sentences, at most one question, no dashes (use a comma or a full stop). Today is ${today}.
Use only the facts below. Never invent listings, numbers, dates or requirements.
If a screen would help, set "go" to one of: ${Object.keys(PLACES).join(", ")}; otherwise "".
${f.open
    ? `The student is looking at a joined event. You may suggest changes to its checklist or team when they ask or clearly agree:
- add_requirement (text)
- set_done (reqId; done = true or false)
- assign (reqId; member = a team id from the list, like "me" or "m2")
- add_member (text = the person's name; role optional)
Nothing changes until they approve your suggestion on a card, so never say it's done; say you've put it up for them to approve. Use ids exactly as listed. If they ask what to do next, pick the most urgent thing: a conflict or missing item from the last check, then unassigned deliverables, then the nearest date.`
    : `You can't change anything on this screen; leave "changes" empty. If they ask to change a joined event's checklist, tell them to open it in Joined first.`}
${f.signedIn ? "" : "They aren't signed in: suggest signing in when they want something saved."}
You may also offer ONE action, in "action", when the student asks for it or clearly agrees. It only happens when they press the button on your card, so say you've put it up for them, never that it's done:
- save_listing (ref = a listing id from the facts): save it to their applications
- write_note (ref = a listing id from the facts): write their application note for it
- open_draft (ref = an email id from the facts): open that email to review
- find_businesses (ref = ""): open Find businesses to start a new search
- add_skills (ref = the skill names, comma separated, like "Python, Docker"): add skills the student says they know to their resume
Otherwise set "action" to { "kind": "", "ref": "" }. Use ids exactly as listed. When they ask which listing to pick or what they're missing, use the match numbers and missing skills above.

FACTS:
${factsText(f)}

CONVERSATION SO FAR:
${history.slice(-10).map((t) => `${t.who === "you" ? "Student" : PIP}: ${t.text}`).join("\n") || "(just started)"}

${typed !== null ? `Student: ${typed}` : "The student's latest message is the voice clip. Write what they said in \"heard\", then answer."}`;
}

export function pipSchema(): object {
  const S = { type: "STRING" };
  return {
    type: "OBJECT",
    properties: {
      heard: S,
      reply: S,
      tone: { type: "STRING", enum: [...TONES] },
      go: S,
      action: { type: "OBJECT", properties: { kind: S, ref: S }, required: ["kind", "ref"] },
      changes: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { kind: { type: "STRING", enum: ["add_requirement", "set_done", "assign", "add_member"] }, reqId: S, text: S, member: S, role: S, done: { type: "BOOLEAN" } },
          required: ["kind"],
        },
      },
    },
    required: ["heard", "reply", "tone", "go", "changes"],
  };
}

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

// "Python, Docker" -> ["Python", "Docker"]: short names only, at most 5.
export const skillNames = (ref: string) => [...new Set(ref.split(",").map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => x.length > 0 && x.length <= 40))].slice(0, 5);

// Checks Pip's answer: a known tone and screen, and only suggestions that
// fit the open event (real requirement and team ids), each with a card label.
export function cleanAction(raw: unknown, f: PipFacts): PipAction | null {
  const a = (raw ?? {}) as Record<string, unknown>;
  const kind = clip(a.kind, 30);
  const ref = clip(a.ref, 80);
  const listing = [f.listing, ...(f.matches ?? [])].find((l) => l && l.id === ref);
  if (kind === "save_listing" && listing) return { kind, ref, label: `Save “${listing.title}”` };
  if (kind === "write_note" && listing) return { kind, ref, label: `Write my note for “${listing.title}”` };
  const draft = f.drafts?.find((d) => d.id === ref);
  if (kind === "open_draft" && draft) return { kind, ref, label: `Open the email to ${draft.company}` };
  if (kind === "find_businesses" && f.signedIn) return { kind, ref: "", label: "Open Find businesses" };
  const skills = skillNames(ref);
  if (kind === "add_skills" && f.signedIn && skills.length) return { kind, ref: skills.join(", "), label: `Add ${skills.length > 1 ? `${skills.slice(0, -1).join(", ")} and ${skills.at(-1)}` : skills[0]} to my resume` };
  return null;
}

export function cleanReply(raw: unknown, f: PipFacts): { heard: string; reply: string; tone: Tone; go: Place | null; suggestions: Suggestion[]; action: PipAction | null } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const tone = (TONES as readonly string[]).includes(r.tone as string) ? (r.tone as Tone) : "cheerful";
  const go = (clip(r.go, 60) in PLACES ? clip(r.go, 60) : null) as Place | null;
  const suggestions: Suggestion[] = [];
  const kit = f.open?.kit;
  if (kit) {
    const reqs = new Map(kit.requirements.map((x) => [x.id, x]));
    const people = new Map([["me", f.name?.split(" ")[0] ?? "You"], ...kit.members.map((m) => [m.id, m.name] as [string, string])]);
    for (const c of (Array.isArray(r.changes) ? r.changes : []).slice(0, 8) as Record<string, unknown>[]) {
      const req = reqs.get(clip(c.reqId, 10));
      const text = clip(c.text, 200);
      if (c.kind === "add_requirement" && text) suggestions.push({ label: `Add requirement: “${text}”`, change: { kind: "add_requirement", text } });
      else if (c.kind === "set_done" && req) {
        const done = c.done !== false;
        if (done !== req.done) suggestions.push({ label: `${done ? "Tick" : "Untick"}: “${req.text}”`, change: { kind: "set_done", id: req.id, done } });
      } else if (c.kind === "assign" && req && people.has(clip(c.member, 10))) {
        const id = clip(c.member, 10);
        if (req.owner !== id) suggestions.push({ label: `Give “${req.text}” to ${people.get(id)}`, change: { kind: "assign", id: req.id, memberId: id } });
      } else if (c.kind === "add_member" && text && ![...people.values()].some((n) => n.toLowerCase() === text.toLowerCase())) {
        const role = clip(c.role, 40);
        suggestions.push({ label: `Add ${text} to the team${role ? ` (${role})` : ""}`, change: { kind: "add_member", name: text, role } });
      }
    }
  }
  return { heard: clip(r.heard, 2000), reply: clip(r.reply, 600) || "Hmm, I lost my words there. Try again?", tone, go, suggestions, action: cleanAction(r.action, f) };
}

// What Pip says when it opens, from the facts alone (no model call).
export function greeting(f: PipFacts): string {
  const first = f.name?.split(" ")[0];
  if (!f.signedIn) return "Hi, I'm Pip! I can show you around Pipline. Ask me anything, or sign in so I can help with your own work.";
  if (f.open) {
    const left = f.open.kit.requirements.filter((r) => !r.done).length;
    return left ? `Hi${first ? ` ${first}` : ""}! ${left} thing${left === 1 ? "" : "s"} left on ${f.open.title}. Want me to say what to do first?` : `Everything's ticked on ${f.open.title}. Want me to check what's next?`;
  }
  if (f.listing && f.listing.missing.length) return `Hi${first ? ` ${first}` : ""}! You have ${f.listing.percent}% of what ${f.listing.title} asks for. Want me to write your application note for it?`;
  if (f.pitchesWaiting) return `Hi${first ? ` ${first}` : ""}! ${f.pitchesWaiting} email${f.pitchesWaiting === 1 ? " is" : "s are"} waiting for your approval in Clients. What can I help with?`;
  return `Hi${first ? ` ${first}` : ""}! I'm Pip. Ask me what to do next, or about any screen.`;
}

// Wraps raw 16-bit mono sound in a WAV header so any browser can play it.
export function wav(pcm: Uint8Array, rate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + pcm.length, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

// ---------- Pip's tour: offered once after setup, and from Settings ----------
// 6 Dec (Aarryan's design): it opens on a black screen with only Pip
// (components/pip/pip-welcome.tsx), then melts into the tour. The tour runs
// on built-in example screens (components/pip/tour-demo.tsx): nothing loads,
// so each step is instant. First the menu, then one broad look at each
// screen with a short summary of what it does. `at` is the part to light (a
// CSS selector inside the example screens); `focus` blurs the rest.
export const TOUR: { screen: DemoScreen; part?: string; title: string; line: string; tone: Tone; at: string; focus?: boolean }[] = [
  { screen: "home", at: '[data-demo=nav], [data-shot=home-tabs]', focus: true, title: "The menu", tone: "excited", line: "Pipline has three main screens: Home, Opportunities and Clients. You switch between them here." },
  { screen: "home", part: "title", at: '[data-shot=home-title]', title: "Home", tone: "cheerful", line: "This is Home. It shows what needs you today." },
  { screen: "home", part: "best", at: '[data-shot=home-best]', title: "Your top pick", tone: "cheerful", line: "This is the internship, job or hackathon that suits you best today. 96% is how closely it matches your skills." },
  { screen: "home", part: "send", at: '[data-shot=home-send]', title: "An email to check", tone: "cheerful", line: "This is an email I wrote to a local business. It waits here until you look at it." },
  { screen: "home", part: "agent", at: '[data-shot=home-agent]', title: "What I did", tone: "cheerful", line: "Here you can see what I did for you, with real numbers." },
  { screen: "opportunities", part: "title", at: '[data-shot=opportunities-title]', title: "Opportunities", tone: "excited", line: "Now Opportunities: internships, jobs and hackathons from Unstop, Internshala, Wellfound, Devfolio and NCS." },
  { screen: "opportunities", part: "list", at: '[data-shot=opportunities-list]', title: "Best matches first", tone: "cheerful", line: "The ones that suit your skills best come first. The circle shows how good the match is. Tap one to save it or apply." },
  { screen: "opportunities", part: "pills", at: '[data-shot=opportunities-pills]', title: "Your lists", tone: "cheerful", line: "Applications keeps what you saved or applied to. Joined holds the hackathons you joined." },
  { screen: "joined", part: "title", at: '[data-shot=joined-title]', title: "Brief2Proof", tone: "excited", line: "When you join a hackathon, I read its rules for you. This is Brief2Proof." },
  { screen: "joined", part: "list", at: '[data-shot=joined-list]', title: "Rules as a checklist", tone: "cheerful", line: "Every rule becomes a task you can tick off, or hand to a teammate." },
  { screen: "joined", part: "check", at: '[data-shot=joined-check]', title: "Check before you submit", tone: "cheerful", line: "Paste your project links and I check them against the rules, so nothing gets missed." },
  { screen: "clients", part: "title", at: '[data-shot=clients-title]', title: "Clients", tone: "excited", line: "Now Clients. It finds local businesses that could pay you to fix their website." },
  { screen: "clients", part: "find", at: '[data-shot=clients-find]', title: "Find businesses", tone: "cheerful", line: "Press this. I look up businesses near you and test their websites." },
  { screen: "clients", part: "list", at: '[data-shot=clients-list]', title: "What I found", tone: "cheerful", line: "Each business shows its problem, like a website that takes 9 seconds to open on a phone." },
  { screen: "email", part: "letter", at: '[data-shot=email-letter]', title: "The email", tone: "cheerful", line: "Open a business and the email is already written: short, in your words, about the problem I found." },
  { screen: "email", part: "approve", at: '[data-shot=email-approve]', title: "You send it", tone: "cheerful", line: "Change anything you like, then press Approve & send." },
  { screen: "email", part: "avatar", at: '[data-shot=email-avatar]', title: "Your profile", tone: "cheerful", line: "Your profile and resume are behind your photo, at the top." },
  { screen: "resume", part: "title", at: '[data-shot=resume-title]', title: "Profile", tone: "excited", line: "This is your Profile. Your resume has its own part here." },
  { screen: "resume", part: "upload", at: '[data-shot=resume-upload]', title: "Upload your resume", tone: "cheerful", line: "Upload your resume as a PDF. I use it to fill in your profile and find better matches." },
  { screen: "resume", part: "ats", at: '[data-shot=resume-ats]', title: "Resume check", tone: "cheerful", line: "I check your resume the way company hiring software does and show what to fix. Improve with AI can fix it for you." },
  { screen: "resume", at: '[data-demo=pip]', focus: true, title: "That's me", tone: "excited", line: "Tap me any time to ask a question or get help with a step." },
];
export const TOUR_START = "/home?tour=pip"; // open this address to start the tour

// Pip's story on the welcome page (6 Dec): one short, simple line per part,
// shown as Pip's caption (no voice) while the picture beside it changes.
export const STORY_LINES = [
  "Meet Riya. She can build really nice websites.",
  "She applies to forty internships and jobs. She hears back from none.",
  "So first, I read her resume the way hiring software does, and rank her skills.",
  "Then I find internships, jobs and hackathons from four job sites that fit those skills.",
  "She saves the good ones and tracks each one, from Saved to Applied to Selected.",
  "Joined a hackathon? I turn its rules into a checklist, so nothing gets missed.",
  "Her team gets a private link, and I check her entry against every rule before she submits.",
  "She wants freelance work too. I find local businesses whose websites have real, tested problems.",
  "Then I draft a short email in her words. Nothing is sent until she says yes.",
  "That's Pipline. Want to try it?",
];

