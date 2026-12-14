// The student's resume, kept in their profile (students.resume).
// It does two jobs:
//  1. Prints as a plain, one-column, ATS-friendly resume (the software
//     companies use to read resumes looks for standard headings and real text).
//  2. Its skills, in the order the student ranks them, make Opportunities
//     matching more accurate: skill #1 counts most.
// Plain rules only, no AI, so tests and scripts can use it.

export type SkillLevel = "top" | "good" | "learning";
export type ResumeSkill = { name: string; level: SkillLevel };
export type Education = { school: string; degree: string; dates: string; detail: string };
export type Experience = { role: string; org: string; dates: string; points: string[] };
export type Project = { name: string; link: string; points: string[] };

export type Resume = {
  headline: string; // "Frontend developer and UI designer"
  email: string;
  phone: string;
  location: string;
  links: string[]; // portfolio, GitHub, LinkedIn
  summary: string;
  skills: ResumeSkill[]; // most wanted first
  wants: string[]; // roles they want next: "Frontend intern"
  education: Education[];
  experience: Experience[];
  projects: Project[];
  achievements: string[];
  updatedAt: string | null;
  importedAt?: string | null; // when a PDF was last read into it (hides the big upload box)
  profileFilledAt?: string | null; // when the Profile was last filled from it (hides "Update from resume")
};

export const emptyResume = (): Resume => ({
  headline: "",
  email: "",
  phone: "",
  location: "",
  links: [],
  summary: "",
  skills: [],
  wants: [],
  education: [],
  experience: [],
  projects: [],
  achievements: [],
  updatedAt: null,
});

const str = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strs = (v: unknown, n: number, max = 300) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);
const objs = <T,>(v: unknown, n: number, f: (o: Record<string, unknown>) => T | null): T[] =>
  Array.isArray(v) ? v.map((o) => (o && typeof o === "object" ? f(o as Record<string, unknown>) : null)).filter((x): x is T => !!x).slice(0, n) : [];

// Whatever comes in (the database, a form, a model's answer), make it a safe Resume.
export function cleanResume(v: unknown): Resume {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  return {
    headline: str(r.headline, 120),
    email: str(r.email, 120),
    phone: str(r.phone, 40),
    location: str(r.location, 80),
    links: strs(r.links, 4, 200),
    summary: str(r.summary, 700),
    skills: objs(r.skills, 20, (s) => {
      const name = str(s.name, 40);
      if (!name || seen.has(name.toLowerCase())) return null;
      seen.add(name.toLowerCase());
      const level = s.level === "top" || s.level === "learning" ? s.level : "good";
      return { name, level };
    }),
    wants: strs(r.wants, 4, 60),
    // Kept as soon as any part is filled in (6 Dec: a degree typed before the
    // college name used to be dropped on save).
    education: objs(r.education, 3, (e) => (str(e.school) || str(e.degree) || str(e.dates) || str(e.detail) ? { school: str(e.school, 120), degree: str(e.degree, 120), dates: str(e.dates, 40), detail: str(e.detail, 200) } : null)),
    experience: objs(r.experience, 5, (e) => (str(e.role) || str(e.org) || str(e.dates) || strs(e.points, 4).length ? { role: str(e.role, 100), org: str(e.org, 100), dates: str(e.dates, 40), points: strs(e.points, 4) } : null)),
    projects: objs(r.projects, 5, (p) => (str(p.name) || str(p.link) || strs(p.points, 3).length ? { name: str(p.name, 100), link: str(p.link, 200), points: strs(p.points, 3) } : null)),
    achievements: strs(r.achievements, 5),
    updatedAt: str(r.updatedAt, 40) || null,
    importedAt: str(r.importedAt, 40) || null,
    profileFilledAt: str(r.profileFilledAt, 40) || null,
  };
}

// A first draft from what the profile already knows, so nobody starts blank.
export function resumeFromProfile(p: {
  name: string;
  bio: string | null;
  city: string | null;
  year_or_grad: string | null;
  skillLabels: string[];
  interests: string[];
  projects: { title: string; one_line: string | null; link: string | null }[];
  email?: string | null;
}): Resume {
  const r = emptyResume();
  r.summary = p.bio ?? "";
  r.location = p.city ? (p.city.includes(",") ? p.city : `${p.city}, India`) : ""; // "Dubai, UAE" already has its country
  r.email = p.email ?? "";
  r.skills = p.skillLabels.map((name, i) => ({ name, level: i < 2 ? "top" : "good" }));
  r.projects = p.projects.filter((x) => x.title).slice(0, 4).map((x) => ({ name: x.title, link: x.link ?? "", points: x.one_line ? [x.one_line] : [] }));
  if (p.year_or_grad) r.education = [{ school: "", degree: "", dates: p.year_or_grad, detail: "" }];
  return r;
}

// Skill names in priority order: top first, then good, then learning.
// Matching uses this list; the student's order is kept inside each level.
export function prioritySkills(r: Pick<Resume, "skills"> | null | undefined): string[] {
  if (!r?.skills?.length) return [];
  const rank: Record<SkillLevel, number> = { top: 0, good: 1, learning: 2 };
  return r.skills
    .map((s, i) => ({ s, i }))
    .sort((a, b) => rank[a.s.level] - rank[b.s.level] || a.i - b.i)
    .map(({ s }) => s.name);
}

// Resume projects and jobs, as name + the words they used, for matching.
export function projectsFor(r: Pick<Resume, "projects" | "experience"> | null | undefined): { name: string; text: string }[] {
  if (!r) return [];
  return [
    ...r.projects.filter((p) => p.name).map((p) => ({ name: p.name, text: [p.name, ...p.points].join(" ") })),
    ...r.experience.filter((e) => e.role || e.org).map((e) => ({ name: e.org ? `your work at ${e.org}` : e.role, text: [e.role, ...e.points].join(" ") })),
  ];
}

// ---- ATS check: plain rules an applicant-tracking system cares about. ----

export type AtsCheck = { ok: boolean; label: string; tip?: string };

const ACTION_START = /^(built|made|designed|created|led|ran|wrote|shipped|launched|developed|improved|reduced|increased|cut|grew|set up|setup|automated|added|redesigned|migrated|organised|organized|managed|taught|won|delivered|implemented|integrated|optimised|optimized|tested|fixed|researched|planned|helped|worked|coded|edited|produced|started|founded|mentored|analysed|analyzed|deployed|trained|handled|converted|refactored|prototyped|drove|owned|coordinated|engineered|crafted|collaborated|enhanced|streamlined|established|conducted|presented|contributed|maintained|styled|configured|architected|scaled|boosted|simplified|translated|illustrated|hosted|volunteered|achieved|earned|completed|cleaned|modelled|modeled|wireframed|animated|ideated|authored|published|spoke|represented|secured|accelerated|reworked|rebuilt|revamped|consolidated|documented|supported|assisted|guided|tutored|lectured|programmed|scripted|debugged|monitored|benchmarked|audited|surveyed|interviewed|tracked|measured|validated|verified|resolved|reviewed|transformed|upgraded|expanded|introduced|initiated|pioneered|spearheaded|directed|supervised|oversaw|hired|negotiated|pitched|sold|marketed|promoted|curated|composed|filmed|photographed|recorded|shot|sketched|painted|drafted|outlined|formulated|devised|invented|engineered|connected|embedded|exported|imported|containerized|containerised|hardened|secured)\b/i;

// The action words above, for the AI prompt (it must start points with one of them).
export const ACTION_WORDS = ACTION_START.source.replace(/^\^\(|\)\\b$/g, "").split("|");

export const allPoints = (r: Resume) => [...r.experience.flatMap((e) => e.points), ...r.projects.flatMap((p) => p.points)];

export function wordCount(r: Resume): number {
  const text = [r.headline, r.summary, ...r.skills.map((s) => s.name), ...allPoints(r), ...r.achievements, ...r.education.map((e) => `${e.school} ${e.degree} ${e.detail}`), ...r.experience.map((e) => `${e.role} ${e.org}`), ...r.projects.map((p) => p.name)].join(" ");
  return text.split(/\s+/).filter(Boolean).length;
}

export function atsChecks(r: Resume, name = ""): AtsCheck[] {
  const points = allPoints(r);
  const summaryWords = r.summary.split(/\s+/).filter(Boolean).length;
  const words = wordCount(r);
  return [
    { ok: Boolean(name.trim()) && /\S+@\S+\.\S+/.test(r.email) && r.phone.replace(/\D/g, "").length >= 10, label: "Name, email and phone at the top", tip: "Recruiters and ATS software need a way to reach you." },
    { ok: summaryWords >= 20 && summaryWords <= 70, label: "A short summary (20–70 words)", tip: summaryWords < 20 ? "Say who you are, what you build, and what you want next." : "Cut it down to two or three lines." },
    { ok: r.skills.length >= 6, label: "At least 6 skills, most important first", tip: "ATS software matches the exact skill words in a listing." },
    { ok: r.experience.length + r.projects.length >= 2, label: "Two or more projects or jobs", tip: "Projects count. Add what you built for a client, a hackathon or yourself." },
    { ok: points.length > 0 && points.every((p) => ACTION_START.test(p)), label: "Every point starts with an action word", tip: "Start with Built, Designed, Cut, Led… not \"Responsible for\"." },
    { ok: points.some((p) => /\d/.test(p)), label: "At least one point has a number", tip: "A real number you measured, like \"load time 9 s to 2 s\" or \"200 users\". Never a made-up one." },
    { ok: points.every((p) => p.split(/\s+/).length <= 30), label: "Points are short (30 words or fewer)" },
    { ok: r.education.some((e) => e.school), label: "Education filled in" },
    { ok: words <= 650, label: "Fits on one page", tip: `About ${words} words now; aim for 650 or fewer.` },
  ];
}

// Standard section names, in the order ATS software expects.
export const SECTIONS = ["Summary", "Skills", "Experience", "Projects", "Education", "Achievements"] as const;
