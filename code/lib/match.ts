// Match Unstop opportunities to a student: their skills, goals, interests and
// city. Plain rules, no AI call, so it's instant and free, and every match
// says in words why it fits. No server imports, so scripts and tests can run it.

import type { Opportunity, UnstopKind } from "./unstop";

// Words that mean each skill on the profile.
export const SKILL_WORDS: Record<string, string[]> = {
  web: ["web", "website", "frontend", "front end", "full stack", "fullstack", "react", "next.js", "javascript", "typescript", "html", "css", "node", "wordpress", "backend", "mern"],
  design: ["design", "designer", "ui", "ux", "figma", "graphic", "brand", "logo", "canva", "illustrator", "photoshop", "visual"],
  seo: ["seo", "search engine", "digital marketing", "google ads", "sem", "performance marketing"],
  chatbot: ["chatbot", "bot", "ai", "llm", "genai", "generative", "machine learning", "automation", "nlp", "prompt"],
  content: ["content", "writing", "writer", "copywriting", "copy", "blog", "editor", "journalism"],
  social: ["social media", "instagram", "marketing", "community", "influencer", "campus ambassador", "brand ambassador"],
  video: ["video", "editing", "editor", "reels", "premiere", "after effects", "motion", "youtube", "film"],
  app: ["app", "android", "ios", "flutter", "react native", "mobile", "kotlin", "swift"],
  // The "I'm a…" answers from setup (lib/profile-options.ts). Student alone says nothing about the work.
  student: [],
  developer: ["developer", "software", "sde", "programming", "coding", "engineer"],
  designer: ["design", "designer", "creative", "ui", "ux", "graphic"],
  marketer: ["marketing", "content", "social media", "brand", "writer"],
  business: ["business", "management", "strategy", "finance", "sales", "operations"],
  engineer: ["engineer", "engineering", "core", "mechanical", "electrical", "civil"],
  // What a student studies.
  "study-cs": ["computer science", "cse", "software", "developer", "programming"],
  "study-it": ["information technology", "software", "developer"],
  "study-ai": ["ai", "data science", "machine learning", "data"],
  "study-ece": ["electronics", "ece", "embedded", "vlsi"],
  "study-ee": ["electrical", "eee", "power systems"],
  "study-mech": ["mechanical", "cad", "automobile"],
  "study-civil": ["civil", "construction"],
  "study-chem": ["chemical", "chemistry"],
  "study-business": ["business", "management", "mba", "bba", "strategy"],
  "study-commerce": ["commerce", "finance", "accounting"],
  "study-design": ["design", "ui", "ux", "graphic"],
  "study-media": ["media", "journalism", "content", "communication"],
  "study-arts": ["arts", "humanities", "writing", "content"],
  "study-science": ["science", "research", "physics", "chemistry", "biology"],
  "study-medicine": ["medical", "healthcare", "pharma", "health"],
  "study-law": ["law", "legal"],
  "study-arch": ["architecture", "interior"],
  // The wider list of professions from setup (lib/profile-options.ts).
  fullstack: ["full stack", "fullstack", "mern", "mean", "web developer", "software developer", "software engineer", "node", "react"],
  frontend: ["frontend", "front end", "front-end", "react", "ui developer", "javascript", "typescript", "next.js", "angular", "vue"],
  backend: ["backend", "back end", "back-end", "node", "django", "spring", "api", "java", "python", "golang", "sql"],
  ai: ["ai", "artificial intelligence", "machine learning", "ml", "deep learning", "llm", "genai", "generative", "nlp", "computer vision"],
  data: ["data", "data science", "data analyst", "analytics", "analyst", "sql", "power bi", "tableau", "excel"],
  devops: ["devops", "cloud", "aws", "azure", "gcp", "docker", "kubernetes", "sre"],
  security: ["security", "cybersecurity", "cyber security", "ethical hacking", "ctf", "penetration", "infosec"],
  game: ["game", "gaming", "unity", "unreal", "game developer"],
  blockchain: ["blockchain", "web3", "crypto", "solidity", "ethereum", "smart contract"],
  graphic: ["graphic", "graphic design", "brand", "logo", "illustrator", "photoshop", "canva", "poster"],
  motion: ["motion", "3d", "blender", "animation", "after effects", "animator"],
  photo: ["photography", "photographer", "photo"],
  marketing: ["marketing", "digital marketing", "growth", "performance marketing", "brand", "ads"],
  product: ["product", "product management", "product manager", "apm"],
  sales: ["sales", "business development", "bde", "growth", "partnerships"],
  finance: ["finance", "accounting", "accountant", "investment", "banking", "equity", "financial"],
  consulting: ["consulting", "consultant", "strategy", "case study", "case competition"],
  hr: ["hr", "human resources", "recruiting", "recruiter", "talent acquisition"],
  operations: ["operations", "supply chain", "logistics"],
  mechanical: ["mechanical", "cad", "solidworks", "autocad", "automobile", "manufacturing"],
  electrical: ["electrical", "ev", "electric vehicle", "power systems"],
  electronics: ["electronics", "embedded", "iot", "vlsi", "arduino", "pcb"],
  civil: ["civil", "construction", "structural"],
  robotics: ["robotics", "robot", "ros", "drone"],
  chemical: ["chemical", "chemistry"],
  law: ["law", "legal", "moot", "policy", "lawyer"],
  healthcare: ["healthcare", "health", "medical", "pharma", "nursing"],
  teaching: ["teaching", "tutor", "teacher", "education"],
  research: ["research", "researcher"],
  architecture: ["architecture", "architect", "interior", "revit"],
  biotech: ["biotech", "biotechnology", "biology", "life sciences", "bioinformatics"],
};

// Which Unstop kinds each goal looks at.
export const GOAL_KINDS: Record<string, UnstopKind[]> = {
  internship: ["internships"],
  job: ["jobs"],
  freelance: ["hackathons", "competitions"],
};

export type StudentForMatch = {
  skills: string[]; // profile skill values: "web", "design"…
  goals: string[]; // "internship", "job", "freelance"
  interests: string[]; // free words the student typed: "fintech", "AI"
  city: string | null;
  year: string | null;
  priority?: string[]; // resume skills, most wanted first: "React", "Figma"
  wants?: string[]; // roles from the resume: "Frontend intern"
  projects?: { name: string; text: string }[]; // resume projects and jobs: name + what was built (8 Dec)
  notForMe?: NotForMe[]; // listings the student said aren't for them, with why (7 Dec)
};

// "Not for me" (7 Dec): the student's own choice, never a fixed cut-off. The
// listing itself is hidden, and ones like it move down the list:
// field = same kind of role, place = same city in person, pay = unpaid ones,
// org = the same organiser. "other" only hides that one listing.
export type NotForMeReason = "field" | "place" | "pay" | "org" | "other";
export type NotForMe = { id: string; reason: NotForMeReason; title: string; org: string; places: string[] };
export const NOT_FOR_ME_REASONS: { key: NotForMeReason; label: string }[] = [
  { key: "field", label: "Not my field" },
  { key: "place", label: "Wrong place" },
  { key: "pay", label: "Unpaid or pay too low" },
  { key: "org", label: "Not this organiser" },
  { key: "other", label: "Something else" },
];

const GENERIC = new Set(["intern", "internship", "internships", "job", "jobs", "role", "trainee", "fresher", "freshers", "remote", "work", "from", "home", "with", "and", "the", "for", "hiring", "hackathon", "competition", "challenge", "2025", "2026", "2027", "executive", "associate", "assistant", "senior", "junior", "full", "time", "part"]);
const roleWords = (title: string) => new Set(title.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length > 2 && !GENERIC.has(w)));

// How far down a listing moves because of what the student turned down.
export function notForMePenalty(o: Opportunity, list: NotForMe[]): number {
  let down = 0;
  const words = roleWords(`${o.title} ${o.roles.join(" ")}`);
  const field = list.filter((n) => n.reason === "field");
  const hits = field.filter((n) => [...roleWords(n.title)].some((w) => words.has(w))).length;
  down += Math.min(30, hits * 15);
  if (list.some((n) => n.reason === "org" && n.org && n.org.toLowerCase() === o.org.toLowerCase())) down += 30;
  if (o.mode !== "online" && list.some((n) => n.reason === "place" && n.places.some((p) => o.places.some((q) => q.toLowerCase() === p.toLowerCase())))) down += 15;
  if (!o.pay && (o.kind === "internships" || o.kind === "jobs") && list.some((n) => n.reason === "pay")) down += 10;
  return down;
}

// The honest part of a match (7 Dec): of the skills the listing asks for,
// which ones the student has. percent is that share, or null when the
// listing names fewer than 2 skills (then there's nothing fair to count).
export type Fit = { asked: string[]; have: string[]; missing: string[]; percent: number | null };
export type Match = { opportunity: Opportunity; score: number; reasons: string[]; fit?: Fit };

// Words that look like a skill but mean other work (7 Dec: "Interior design"
// showed up for UI designers). If the title or the asked skill has one of
// these, that skill doesn't count as a match.
const NOT_THIS: Record<string, string[]> = {
  design: ["interior", "fashion", "textile", "jewellery", "jewelry", "mechanical design", "machine design", "circuit design", "vlsi", "chip design", "landscape", "architectural", "civil", "structural", "pcb design", "instructional design"],
  web: ["web3", "webinar", "spider web"],
  content: ["content moderation", "content moderator"],
  social: ["social work", "social worker", "social science", "social sciences"],
  video: ["video surveillance", "cctv"],
  app: ["application engineer", "applied", "apparel"],
  chatbot: ["ai trainer", "data annotation", "annotator"],
  marketing: ["tele marketing", "telemarketing", "field marketing"],
};
for (const k of ["designer", "graphic", "study-design"]) NOT_THIS[k] = NOT_THIS.design;
for (const k of ["frontend", "fullstack"]) NOT_THIS[k] = NOT_THIS.web;
const wrongKind = (skill: string, text: string) => (NOT_THIS[skill] ?? []).some((w) => has(text, w));

// What may count as "you have this skill" (8 Dec: "C++ Programming Language,
// which you listed" showed for a student who never listed C++, because
// "programming" is a word for studying computer science). What you study and
// the "I'm a…" answer say what kind of work suits you, not which tools you
// know, so they never tick an asked skill. Broad words like "programming",
// "software" or "data" don't either: only specific ones ("react", "figma").
const NOT_A_SKILL_CLAIM = new Set(["student", "developer", "designer", "marketer", "business", "engineer"]);
const BROAD = new Set(["programming", "coding", "software", "developer", "engineer", "engineering", "core", "data", "science", "computer science", "cse", "information technology", "creative", "management", "business", "media", "arts", "humanities", "communication", "research", "app", "web", "work"]);
// Whole fields, not skills: never named as "your skill" on a card.
const FIELDS = new Set([...BROAD, "computer science", "data science", "web development", "app development", "artificial intelligence", "ai", "machine learning", "information technology", "engineering", "design", "marketing", "management", "finance"]);
const claimWords = (k: string) => (k.startsWith("study-") || NOT_A_SKILL_CLAIM.has(k) ? [] : (SKILL_WORDS[k] ?? [k]).filter((w) => w.length > 1 && !BROAD.has(w)));

// Same skill, other names (8 Dec: "Artificial Intelligence (AI)" showed as
// missing for a student whose interest is AI). Kept in step with SAME in pip-tips.ts.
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
// Asked on almost every listing and not a skill you can show: left out of
// the count, so "Problem Solving" doesn't pull every % down (8 Dec).
const SOFT = new Set([
  "problem solving", "problem-solving", "communication", "communication skills", "english", "english proficiency", "english proficiency (spoken)", "english proficiency (written)",
  "teamwork", "team work", "team player", "leadership", "time management", "critical thinking", "analytical skills", "analytical thinking", "interpersonal skills",
  "creativity", "creative thinking", "presentation skills", "adaptability", "attention to detail", "decision making", "self motivated", "hard working", "collaboration",
  "logical reasoning", "multitasking", "verbal communication", "written communication", "public speaking",
]);
const low = (x: string) => x.toLowerCase().trim().replace(/\s+/g, " ");
// "Artificial Intelligence (AI)" -> itself, "artificial intelligence", "ai", and their other names.
function namesFor(x: string): string[] {
  const n = low(x);
  const parts = [n, n.replace(/\s*\([^)]*\)\s*/g, " ").trim(), ...[...n.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim())].filter(Boolean);
  return uniq(parts.flatMap((p) => SAME.find((g) => g.includes(p)) ?? [p]));
}

// Which asked skills the student has: skills on their resume, things they
// used in resume projects and jobs, their interests (domains like AI), and
// specific words from the profession they picked. Soft skills don't count.
export function skillFit(o: Opportunity, s: StudentForMatch): Fit {
  const asked = uniq(o.skills.map((x) => x.trim()).filter((x) => x && x.length <= 40 && !SOFT.has(low(x)))).slice(0, 12);
  const mine = uniq([...(s.priority ?? []), ...s.interests].filter((x) => x.trim()).flatMap(namesFor));
  const hasIt = (name: string) => {
    const names = namesFor(name);
    if (names.some((n) => mine.some((r) => r === n || has(n, r)))) return true;
    if ((s.projects ?? []).some((p) => names.some((n) => n.length > 1 && has(p.text, n)))) return true; // used in a project or job
    const n = low(name);
    return s.skills.some((k) => !wrongKind(k, n) && claimWords(k).some((w) => has(n, w)));
  };
  const have = asked.filter(hasIt);
  const missing = asked.filter((x) => !have.includes(x));
  return { asked, have, missing, percent: asked.length >= 2 ? Math.round((have.length / asked.length) * 100) : null };
}

// Senior roles: the title says so, or the listing asks for 3+ years.
const SENIOR_TITLE = /\b(senior|sr\.?|lead|principal|staff|head of|director|vp|vice president|architect|manager)\b/i;
export function tooSenior(o: Opportunity): boolean {
  if (o.kind !== "jobs") return false;
  if (SENIOR_TITLE.test(o.title)) return true;
  const years = o.summary.match(/\b(\d+)\+? years?\b/i) ?? o.summary.match(/\b(\d+) years? - \d+ years?/i);
  return Boolean(years && Number(years[1]) >= 3);
}

// Whole words only. "+" and "#" count as part of a word, so "C" never
// matches inside "C++" or "C#" (8 Dec).
const has = (hay: string, word: string) => new RegExp(`(^|[^a-z0-9+#])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9+#]|$)`, "i").test(hay);

export function scoreOpportunity(o: Opportunity, s: StudentForMatch, now = Date.now()): Match {
  const reasons: string[] = [];
  let score = 0;
  const head = `${o.title} ${o.roles.join(" ")}`.toLowerCase();
  const skillText = o.skills.join(" | ").toLowerCase();
  const body = o.summary.toLowerCase();

  // Skills: the strongest signal. Title or role match counts most.
  for (const skill of s.skills) {
    const words = SKILL_WORDS[skill] ?? [skill];
    // "Interior design" is not a UI designer's work: no points, and a small
    // push down so it doesn't sit near real matches.
    if (wrongKind(skill, head)) {
      score -= 8;
      continue;
    }
    const inHead = words.find((w) => has(head, w));
    const inSkills = o.skills.filter((name) => !wrongKind(skill, name.toLowerCase()) && claimWords(skill).some((w) => has(name.toLowerCase(), w)));
    // These profile picks are fields ("computer science", "web development"),
    // not skills, so they move a listing up but never write a line on the
    // card (8 Dec, his rule: lines name real skills like React or SQL, which
    // come from the resume and its projects below).
    if (inHead) score += 30;
    else if (inSkills.length) score += 18;
    else if (words.some((w) => has(body, w))) score += 6;
  }

  // Resume skills, ranked by the student: #1 counts most, and a listing
  // that asks for one of their top skills says so.
  (s.priority ?? []).slice(0, 10).forEach((skill, i) => {
    const weight = Math.max(4, 16 - i * 2);
    const say = (line: string) => { if (!FIELDS.has(skill.toLowerCase())) reasons.push(line); };
    if (has(head, skill)) {
      score += weight + 6;
      say(i < 3 ? `Wants ${skill}, one of your top skills` : `Wants ${skill}, from your resume`);
    } else if (o.skills.some((n) => has(n, skill))) {
      score += weight;
      say(i < 3 ? `Asks for ${skill}, one of your top skills` : `Asks for ${skill}, from your resume`);
    } else if (has(body, skill)) score += 2;
  });

  // Projects and jobs on the resume (8 Dec): an asked skill the student
  // actually used in one counts, and the card names that project.
  const used = (s.projects ?? []).flatMap((p) => o.skills.filter((n) => n.length > 1 && has(p.text, n)).map((n) => ({ p, n })))[0];
  if (used && !FIELDS.has(used.n.toLowerCase())) {
    score += 10;
    reasons.push(`You used ${used.n} in ${used.p.name}`);
  }

  // Roles the resume says they want next.
  for (const w of s.wants ?? []) {
    const words = w.toLowerCase().split(/\s+/).filter((x) => x.length > 2 && !["intern", "internship", "role", "job"].includes(x));
    if (words.length && words.every((x) => has(head, x))) {
      score += 15;
      reasons.unshift(`The kind of role you want: ${w}`);
      break;
    }
  }

  // Interests the student typed.
  for (const i of s.interests) {
    if (!i.trim()) continue;
    if (has(head, i) || has(skillText, i)) {
      score += 20;
      reasons.push(`Matches your interest in ${i}`);
    } else if (has(body, i)) {
      score += 8;
      reasons.push(`Mentions ${i}`);
    }
  }

  // Goals: the kind of opportunity they want.
  if (s.goals.some((g) => (GOAL_KINDS[g] ?? []).includes(o.kind))) score += 10;

  // Place: online works for everyone; in-person in their city is a plus.
  if (o.mode === "online") {
    score += 6;
    reasons.push("Online, so you can do it from anywhere");
  } else if (s.city && o.places.some((p) => p.toLowerCase() === s.city!.toLowerCase())) {
    score += 12;
    reasons.push(`In ${s.city}`);
  } else if (o.places.length) score -= 6;

  // Deadline: closing soon is worth knowing; already closed is out.
  if (o.deadline) {
    const days = Math.ceil((Date.parse(o.deadline) - now) / 86_400_000);
    if (days >= 0 && days <= 3) reasons.push(days === 0 ? "Closes today" : `Closes in ${days} day${days === 1 ? "" : "s"}`);
  }

  // Roles for people with years of work behind them (senior, lead, "5+ years")
  // sit well below student-level ones (7 Dec: senior jobs topped Jobs).
  if (tooSenior(o)) score -= 30;

  // Paid is better.
  if (o.pay) score += 4;
  // Fewer applicants, better odds.
  if (o.applicants !== null && o.applicants < 50) {
    score += 4;
    reasons.push(`Only ${o.applicants} applied so far`);
  }

  // Having most of what it asks for counts too (up to 15 points), and a
  // listing that asks for many things you don't have drops a little.
  const fit = skillFit(o, s);
  if (fit.percent !== null) score += Math.round((fit.percent / 100) * 15) - (fit.have.length === 0 && fit.asked.length >= 3 ? 6 : 0);

  return { opportunity: o, score, reasons: uniq(reasons).slice(0, 4), fit };
}

export function rankOpportunities(list: Opportunity[], s: StudentForMatch, now = Date.now()): Match[] {
  const seen = new Set<string>(s.notForMe?.map((n) => n.id) ?? []); // turned down: never shown
  const ranked = list
    .filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true)))
    .filter((o) => !o.deadline || !(Date.parse(o.deadline) < now)) // closed: never shown
    .map((o) => scoreOpportunity(tidyListing(o), s, now))
    .map((m) => (s.notForMe?.length ? { ...m, score: m.score - notForMePenalty(m.opportunity, s.notForMe) } : m))
    .filter((m) => m.score > -50)
    .sort((a, b) => b.score - a.score);
  return byPercent(ranked);
}

// The % shown on each card. Same rule as matchPercent in
// opportunity-format.ts (kept in step there; a test checks they agree):
// the share of asked skills you have, else a score guess capped at 50.
export function shownPercent(m: { score: number; fit?: { percent: number | null } }): number {
  if (m.fit && m.fit.percent !== null) return m.fit.percent;
  return Math.min(50, Math.max(20, Math.min(99, Math.round(40 + m.score * 0.7))));
}

// The order on screen (8 Dec, his ask): strictly by the match % shown on each
// card, highest first. Listings with the same % are ordered by score, with
// the site mix below as the tie-breaker so one site doesn't hog a run.
export function byPercent(ranked: Match[]): Match[] {
  const groups = new Map<number, Match[]>();
  for (const m of ranked) {
    const p = shownPercent(m);
    groups.set(p, [...(groups.get(p) ?? []), m]);
  }
  // Same %: listings with a real skill count go before guesses (8 Dec:
  // Devfolio lists no skills, so its % is only a guess).
  const counted = (m: Match) => m.fit?.percent != null;
  return [...groups.keys()].sort((a, b) => b - a).flatMap((p) => {
    const g = groups.get(p)!;
    return [...mixSources(g.filter(counted)), ...mixSources(g.filter((m) => !counted(m)))];
  });
}

// Search-only other names (8 Dec): broader than SAME above, because a
// search can be generous where the skill count must be strict.
const SEARCH_SAME: string[][] = [
  ["ctf", "capture the flag", "cybersecurity", "cyber security", "ethical hacking"],
  ["ml", "machine learning", "deep learning"],
  ["ai", "artificial intelligence", "genai", "generative ai"],
  ["ui", "ux", "ui/ux", "user interface", "user experience", "product design"],
  ["web dev", "web development", "web developer", "frontend", "full stack"],
  ["app dev", "app development", "android", "ios", "flutter", "mobile app"],
  ["data science", "data scientist", "data analyst", "data analytics"],
  ["blockchain", "web3", "crypto", "solidity"],
  ["dsa", "data structures and algorithms", "competitive programming"],
  ["devops", "cloud", "aws", "docker", "kubernetes"],
  ["iot", "internet of things", "embedded"],
  ["marketing", "digital marketing", "growth marketing"],
];
const searchNames = (w: string) => uniq([...namesFor(w), ...(SEARCH_SAME.find((g) => g.includes(w)) ?? [])]);

// One letter off (a typo): swap, missing, extra or wrong letter.
function oneOff(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
const wordsOf = (text: string) => text.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean);

// A typed search (8 Dec: "CTF" brought up a digital marketing internship,
// because the job sites' own search is loose). Every word you typed must
// appear as a whole word, or one of its other names ("CTF" = "capture the
// flag" = "cybersecurity"), or with a one-letter typo for words of 5+
// letters ("pyhton"). Short words must be exact, so "CTF" never matches
// "CTR". Ones with it in the title, role or skills come first; ones that
// only mention it in the description come after. Inside each group the
// match % order stays.
export function searchMatches(ranked: Match[], search: string): Match[] {
  const words = search.toLowerCase().split(/[\s,]+/).map((w) => w.trim()).filter(Boolean);
  if (!words.length) return ranked;
  // The whole phrase first ("capture the flag", "machine learning"), else word by word.
  const phrase = words.join(" ");
  const terms = words.length > 1 && searchNames(phrase).length > 1 ? [phrase] : words;
  const found = (text: string, w: string) => {
    if (searchNames(w).some((n) => has(text, n))) return true;
    return w.length >= 5 && wordsOf(text).some((t) => t.length >= 4 && oneOff(t, w));
  };
  const strong: Match[] = [];
  const weak: Match[] = [];
  for (const m of ranked) {
    const o = m.opportunity;
    const head = `${o.title} | ${o.roles.join(" | ")} | ${o.skills.join(" | ")}`;
    const all = `${head} | ${o.org} | ${o.summary}`;
    if (!terms.every((w) => found(all, w))) continue;
    (terms.every((w) => found(head, w)) ? strong : weak).push(m);
  }
  return [...strong, ...weak];
}

// Best match first, then by score. Each site keeps its place by score, but
// one site can't fill more than 2 rows in a row while another site has a
// listing close behind (within CLOSE points, about 14% fit). So every site
// shows near the top without a weak match jumping above much better ones
// (7 Dec: a 51% Devfolio card sat 3rd, above 88% picks). Listings that match
// nothing you do (score 0 or less) come after the ones that match something.
const siteOf = (id: string) => id.split(":")[0];
const CLOSE = 20;

export function mixSources(ranked: Match[]): Match[] {
  const take = (list: Match[]) => {
    const pool = [...list].sort((a, b) => b.score - a.score);
    const out: Match[] = [];
    while (pool.length) {
      let pick = 0;
      const a = out.at(-1), b = out.at(-2);
      const top = siteOf(pool[0].opportunity.id);
      if (a && b && siteOf(a.opportunity.id) === top && siteOf(b.opportunity.id) === top) {
        const other = pool.findIndex((m) => siteOf(m.opportunity.id) !== top);
        if (other > 0 && pool[other].score >= pool[0].score - CLOSE) pick = other;
      }
      out.push(pool.splice(pick, 1)[0]);
    }
    return out;
  };
  return [...take(ranked.filter((m) => m.score > 0)), ...take(ranked.filter((m) => m.score <= 0))];
}

// Devfolio cards: its page gives some names as web names ("hackodisha-6.0")
// and no organiser, so the title is tidied and the line under it shows the
// theme instead of "Devfolio" (which is the site, not who runs it).
export function tidyListing(o: Opportunity): Opportunity {
  if (!o.id.startsWith("devfolio:")) return o;
  const plain = /^[a-z0-9.-]+$/.test(o.title) ? o.title.replace(/-/g, " ").replace(/\b([a-z])/g, (c) => c.toUpperCase()) : o.title;
  const theme = o.roles.length ? o.roles.slice(0, 2).join(", ") : "Open theme";
  return { ...o, title: plain, org: o.org === "Devfolio" ? `Hackathon · ${theme}` : o.org };
}

// What to search Unstop for, from the profile: a few short words.
export function searchWordsFor(s: StudentForMatch): string[] {
  // Words the student typed themselves are searched as they are.
  return uniq([...(s.priority ?? []).slice(0, 1), ...s.interests.filter(Boolean), ...s.skills.map((k) => SEARCH_WORDS[k] ?? k.toLowerCase()).filter(Boolean)]).slice(0, 3);
}

// Unstop kinds to read for this student, most wanted first.
export function kindsFor(s: StudentForMatch): UnstopKind[] {
  const out = uniq(s.goals.flatMap((g) => GOAL_KINDS[g] ?? [])) as UnstopKind[];
  return out.length ? out : ["internships", "hackathons"];
}

const SEARCH_WORDS: Record<string, string> = {
  web: "web development", design: "ui ux design", seo: "digital marketing", chatbot: "ai", content: "content writing", social: "social media", video: "video editing", app: "app development",
  fullstack: "full stack", frontend: "frontend", backend: "backend", ai: "machine learning", data: "data science", devops: "cloud", security: "cybersecurity", game: "game development",
  blockchain: "blockchain", graphic: "graphic design", motion: "animation", photo: "photography", marketing: "marketing", product: "product management", sales: "business development",
  finance: "finance", consulting: "consulting", hr: "human resources", operations: "operations", mechanical: "mechanical", electrical: "electrical", electronics: "electronics",
  civil: "civil engineering", robotics: "robotics", chemical: "chemical engineering", law: "law", healthcare: "healthcare", teaching: "teaching", research: "research",
  architecture: "architecture", biotech: "biotechnology",
  student: "", developer: "software developer", designer: "design", marketer: "marketing", business: "business", engineer: "engineering",
  "study-cs": "computer science", "study-it": "information technology", "study-ai": "data science", "study-ece": "electronics", "study-ee": "electrical",
  "study-mech": "mechanical", "study-civil": "civil engineering", "study-chem": "chemical engineering", "study-business": "business", "study-commerce": "finance",
  "study-design": "design", "study-media": "media", "study-arts": "content writing", "study-science": "research", "study-medicine": "healthcare",
  "study-law": "law", "study-arch": "architecture",
};

function uniq(a: string[]): string[] {
  const seen = new Set<string>();
  return a.filter((x) => (seen.has(x.toLowerCase()) ? false : (seen.add(x.toLowerCase()), true)));
}
