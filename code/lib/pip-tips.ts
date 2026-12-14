// Pip's tips (5 Dec): Pip as a small assistant that speaks up on its own.
// Every tip comes from data Pipline already has (saved Unstop listings,
// joined events, client drafts), so tips cost no extra Olostep or Gemini
// calls. Pip shows the best new one in a bubble once in a while, and all of
// them in its panel.
//
// Only type imports, so tests can run this file directly.
import type { Match, StudentForMatch } from "./match";
import type { Opportunity } from "./unstop";

export type TipKind = "draft" | "new" | "closing" | "skill" | "event";
// `learn`: skills to learn; Pip's panel shows "Where can I learn it?" first
// and the link (href, "add to my profile") as the second choice.
export type Tip = { id: string; kind: TipKind; title: string; text: string; href: string; action: string; learn?: string[] };

// Homingo Learn (learn.homingo.co.in), the learning site of the Homingo
// Hack Days organisers. Its catalogue is about AI agents, Claude Code and
// short videos, so only skills in that area get a link. Every URL below was
// opened and checked on 8 Dec 2026; nothing is guessed from the skill name.
const HOMINGO = "https://learn.homingo.co.in";
const HOMINGO_PICKS: { test: RegExp; label: string; path: string }[] = [
  { test: /\b(voice|speech|conversational)\b/, label: "Homingo Learn: real-time voice agent course", path: "/courses/build-real-time-voice-agent" },
  { test: /\b(multi[- ]?agent|research agents?)\b/, label: "Homingo Learn: multi-agent course", path: "/courses/multi-agent-research-team" },
  { test: /\b(llm ?ops|ml ?ops|ai safety|guardrails?|evals?|llm evaluation)\b/, label: "Homingo Learn: production AI agents course", path: "/courses/production-ai-agents" },
  { test: /\b(claude|claude code)\b/, label: "Homingo Learn: Claude Code guide", path: "/guides/claude-code-kya-hai-hindi" },
  {
    test: /\b(ai|a\.i\.|artificial intelligence|gen ?ai|generative ai|llms?|large language models?|agentic|ai agents?|mcp|chat ?bots?|langchain|langgraph|openai|gpt|gemini|prompt engineering|prompting|rag)\b/,
    label: "Homingo Learn: build an AI agent + MCP server",
    path: "/courses/build-ship-ai-agent-mcp-server",
  },
  { test: /\b(data structures?|dsa)\b/, label: "Homingo Learn: data structures guide", path: "/guides/data-structure-animation-svg" },
  { test: /\b(video editing|video creation|animation|motion graphics|reels|youtube|shorts|content creation)\b/, label: "Homingo Learn: AI video guide", path: "/guides/faceless-youtube-shorts-ai-claude-code" },
];

// The Homingo Learn page for a skill, or null when Homingo has none for it.
export function homingoLearn(skill: string): { label: string; url: string } | null {
  const k = skill.toLowerCase();
  const pick = HOMINGO_PICKS.find((p) => p.test.test(k));
  return pick ? { label: pick.label, url: HOMINGO + pick.path } : null;
}

// Places to learn a skill: Homingo Learn first when it has a matching course
// or guide, then searches on well-known free course sites, so the links
// always work and nothing is made up.
export function learnLinks(skill: string): { label: string; url: string }[] {
  const q = encodeURIComponent(skill);
  const homingo = homingoLearn(skill);
  return [
    ...(homingo ? [homingo] : []),
    { label: "YouTube full courses", url: `https://www.youtube.com/results?search_query=${q}+full+course` },
    { label: "freeCodeCamp guides", url: `https://www.freecodecamp.org/news/search/?query=${q}` },
    { label: "Coursera (free to audit)", url: `https://www.coursera.org/search?query=${q}` },
  ];
}

export type TipInput = {
  now: number;
  notify?: Partial<Record<"matches" | "deadlines", boolean>>;
  student: StudentForMatch;
  matches: Match[]; // every ranked listing Pipline has read (all kinds)
  tracked: string[]; // refs the student already saved, applied to or joined
  pitchesWaiting: number;
  joined: { id: string; data: Opportunity; left: number; next: { label: string; date: string } | null }[];
};

const DAY = 86_400_000;
// The same number the listing shows (matchPercent in opportunity-format).
const fit = (m: Match) => (m.fit && m.fit.percent !== null ? m.fit.percent : Math.min(50, Math.max(20, Math.round(40 + m.score * 0.7))));
const oid = (o: Opportunity) => o.id.replace("unstop:", "");
const kindWord = { internships: "internship", jobs: "job", hackathons: "hackathon", competitions: "competition" } as const;

function daysTo(date: string | null, now: number): number | null {
  if (!date) return null;
  const t = Date.parse(date);
  return Number.isNaN(t) ? null : Math.ceil((t - now) / DAY);
}

// Short and long names for the same skill, so "AI" on a resume counts for
// "Artificial Intelligence" on a listing.
const SAME: string[][] = [
  ["ai", "artificial intelligence", "a.i."],
  ["ml", "machine learning"],
  ["dl", "deep learning"],
  ["nlp", "natural language processing"],
  ["js", "javascript"],
  ["ts", "typescript"],
  ["ui/ux", "ui ux", "ux/ui", "ui/ux design", "ui ux design"],
  ["dsa", "data structures and algorithms", "data structures & algorithms"],
  ["genai", "gen ai", "generative ai"],
  ["llm", "llms", "large language models"],
  ["node", "node.js", "nodejs"],
  ["react", "react.js", "reactjs"],
  ["next", "next.js", "nextjs"],
];
const norm = (x: string) => x.toLowerCase().trim().replace(/\s+/g, " ");
const sameAs = (x: string) => SAME.find((g) => g.includes(norm(x))) ?? [norm(x)];

// The skills a student already has, in lower case, for comparing.
function known(s: StudentForMatch): Set<string> {
  return new Set([...(s.priority ?? []), ...s.interests, ...s.skills].flatMap(sameAs));
}

// Asked on almost every listing and not something you take a course in.
// These used to win "Worth learning" for everyone (8 Dec: "Artificial
// Intelligence and Problem Solving" on every account).
const SOFT = new Set([
  "problem solving", "problem-solving", "communication", "communication skills", "english", "english proficiency", "english proficiency (spoken)", "english proficiency (written)",
  "teamwork", "team work", "team player", "leadership", "time management", "critical thinking", "analytical skills", "analytical thinking", "interpersonal skills",
  "creativity", "creative thinking", "presentation skills", "adaptability", "attention to detail", "decision making", "self motivated", "hard working", "collaboration",
  "logical reasoning", "multitasking", "verbal communication", "written communication", "public speaking", "ms-office", "ms office", "microsoft office",
]);

// The skills worth learning for THIS student: the ones their own best matches
// keep asking for, which they don't have yet. A skill that every listing
// asks for (so it would show up for everyone) counts for less than one that
// is special to this student's matches.
export function skillGap(student: StudentForMatch, matches: Match[], top = 30): { name: string; n: number; example: string }[] {
  const mine = known(student);
  const best = matches.slice(0, top);
  const missingIn = (m: Match) => {
    const asked = m.fit ? m.fit.missing : m.opportunity.skills;
    return [...new Set(asked.map(norm))].filter((k) => k && !SOFT.has(k) && !sameAs(k).some((a) => mine.has(a)));
  };
  // How often each skill comes up across every listing read for this student.
  const everywhere = new Map<string, number>();
  for (const m of matches) for (const k of new Set(m.opportunity.skills.map((x) => sameAs(x)[0]))) everywhere.set(k, (everywhere.get(k) ?? 0) + 1);
  const counts = new Map<string, { name: string; n: number; weight: number; example: string }>();
  best.forEach((m, i) => {
    for (const k of missingIn(m)) {
      const key = sameAs(k)[0];
      const name = m.opportunity.skills.find((x) => norm(x) === k) ?? k;
      const c = counts.get(key) ?? { name, n: 0, weight: 0, example: m.opportunity.title };
      c.n++;
      c.weight += 1 - i / (best.length * 2); // higher matches count a bit more
      counts.set(key, c);
    }
  });
  const lift = (key: string, n: number) => {
    if (matches.length <= best.length * 1.5) return 1; // too few listings to compare
    const share = (everywhere.get(key) ?? n) / matches.length;
    return Math.min(3, n / best.length / Math.max(share, 0.02));
  };
  return [...counts.entries()]
    .filter(([key, c]) => c.n >= 3 && lift(key, c.n) >= 0.8)
    .sort(([ka, a], [kb, b]) => b.weight * lift(kb, b.n) - a.weight * lift(ka, a.n))
    .slice(0, 2)
    .map(([, c]) => ({ name: c.name, n: c.n, example: c.example }));
}

export function pipTips(t: TipInput): Tip[] {
  const out: Tip[] = [];
  const mine = known(t.student);
  const fresh = t.matches.filter((m) => !t.tracked.includes(m.opportunity.id));

  // 1. Client emails waiting for approval.
  if (t.pitchesWaiting > 0)
    out.push({
      id: `draft:${t.pitchesWaiting}`,
      kind: "draft",
      title: `${t.pitchesWaiting} client email${t.pitchesWaiting === 1 ? "" : "s"} ready`,
      text: `${t.pitchesWaiting === 1 ? "An email is" : `${t.pitchesWaiting} emails are`} drafted and waiting for you. Read ${t.pitchesWaiting === 1 ? "it" : "them"} and approve the good ${t.pitchesWaiting === 1 ? "one" : "ones"}. Nothing goes out until you do.`,
      href: "/pipeline",
      action: "Review",
    });

  // 2. A joined event with a date coming up and things still to do.
  for (const j of t.joined) {
    const d = j.next ? daysTo(j.next.date, t.now) : null;
    if (d !== null && d >= 0 && d <= 5 && j.left > 0)
      out.push({
        id: `event:${j.id}:${j.next!.date}`,
        kind: "event",
        title: `${j.data.title}: ${d === 0 ? "today" : `${d} day${d === 1 ? "" : "s"} left`}`,
        text: `${j.next!.label} is ${d === 0 ? "today" : `in ${d} day${d === 1 ? "" : "s"}`}, and ${j.left} thing${j.left === 1 ? " is" : "s are"} still open on your checklist.`,
        href: `/joined/${j.id}`,
        action: "Open checklist",
      });
  }

  // Sources such as Devfolio supply no posted date. Describe those as
  // matches and use a stable listing ID so a repeat scan stays read.
  const perKind = new Map<Opportunity["kind"], number>();
  for (const m of fresh) {
    const o = m.opportunity;
    const count = perKind.get(o.kind) ?? 0;
    const left = daysTo(o.deadline, t.now);
    if (count >= 2 || fit(m) < 60 || (left !== null && left < 1)) continue;
    const age = o.updatedAt ? t.now - Date.parse(o.updatedAt) : null;
    if (age !== null && !(age >= 0 && age <= 2 * DAY)) continue;
    // A closing reminder below already covers undated jobs ending this week.
    if (age === null && (o.kind === "jobs" || o.kind === "internships") && left !== null && left <= 3 && fit(m) >= 70 && t.notify?.deadlines !== false) continue;
    perKind.set(o.kind, count + 1);
    out.push({
      id: `new:${o.id}`,
      kind: "new",
      title: age === null ? `Matched ${kindWord[o.kind]}: ${o.title}` : `New ${kindWord[o.kind]}: ${o.title}`,
      text: `I found this at ${o.org}. You have ${fit(m)}% of what it asks for.${o.pay ? ` ${o.pay}.` : ""}`,
      href: `/opportunities?k=${o.kind}&o=${oid(o)}`,
      action: "Have a look",
    });
  }

  // 4. A good internship or job that closes within 3 days.
  const closing = fresh.find((m) => {
    const left = daysTo(m.opportunity.deadline, t.now);
    return (m.opportunity.kind === "internships" || m.opportunity.kind === "jobs") && fit(m) >= 70 && left !== null && left >= 0 && left <= 3;
  });
  if (closing) {
    const o = closing.opportunity;
    const left = daysTo(o.deadline, t.now)!;
    out.push({
      id: `closing:${o.id}`,
      kind: "closing",
      title: `Closes ${left === 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`}: ${o.title}`,
      text: `A ${fit(closing)}% fit at ${o.org}${o.pay ? `, ${o.pay}` : ""}. Apply before it's gone.`,
      href: `/opportunities?k=${o.kind}&o=${oid(o)}`,
      action: "Open it",
    });
  }

  // 5. Skills: for a joined hackathon, the skills it asks for that you haven't listed.
  for (const j of t.joined.slice(0, 2)) {
    const gap = j.data.skills.filter((s) => !SOFT.has(norm(s)) && !sameAs(s).some((a) => mine.has(a))).slice(0, 3);
    if (gap.length)
      out.push({
        id: `skill:${j.id}:${gap.join(",")}`,
        kind: "skill",
        title: `Learn for ${j.data.title}: ${list(gap)}`,
        text: `It asks for ${list(gap)}. Learn the basics before it starts, or bring a teammate who knows ${gap.length === 1 ? "it" : "them"}.`,
        href: "/profile/resume",
        action: "I know it, add to my resume",
        learn: gap,
      });
  }

  // 6. Skills your own best matches keep asking for that you haven't listed.
  const top = skillGap(t.student, t.matches);
  if (top.length)
    out.push({
      id: `skill:top:${top.map((c) => c.name).join(",")}`,
      kind: "skill",
      title: `Worth learning: ${top.map((c) => c.name).join(" and ")}`,
      text: `${top[0].n} of your best matches ask for ${top[0].name}, like ${top[0].example}${top[1] ? `, and ${top[1].n} ask for ${top[1].name}` : ""}. Learning ${top.length === 1 ? "it" : "them"} opens up more of them.`,
      href: "/profile/resume",
      action: "I know it, add to my resume",
      learn: top.map((c) => c.name),
    });

  return out.filter((tip) => {
    if (tip.kind === "new") return t.notify?.matches !== false;
    if (tip.kind === "event" || tip.kind === "closing") return t.notify?.deadlines !== false;
    return true;
  });
}

function list(a: string[]): string {
  return a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;
}
