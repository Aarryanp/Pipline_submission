// Shapes of the data the screens show. They match the tables in supabase/schema.sql.

export type Goal = "internship" | "freelance" | "job";

export type Student = {
  id: string;
  name: string;
  bio: string | null;
  photo_url: string | null;
  year_or_grad: string | null;
  goal: string | null; // one or more of Goal, saved as "freelance,internship"
  skill_types: string[];
  city: string | null;
  voice_samples: string[];
  daily_limit: number;
  notify?: Partial<Record<"replies" | "matches" | "deadlines", boolean>>;
  interests?: string[]; // free words like "fintech", "AI" (3 Dec; older databases don't have it)
  resume?: unknown; // the resume as saved (see lib/resume.ts); read it through cleanResume (4 Dec)
};

export type TrackStatus = "saved" | "applied" | "interview" | "offer" | "closed";

// An Unstop opportunity the student saved or applied to.
export type TrackedItem = {
  id: string;
  ref: string;
  status: TrackStatus;
  data: import("./unstop").Opportunity;
  note: string | null;
  updated_at: string;
  joined?: boolean; // has a Brief2Proof checklist (pressed Join)
};

export type PortfolioItem = {
  id: string;
  title: string;
  skill_tag: string | null;
  image_url: string | null;
  link: string | null;
  one_line: string | null;
  github_url?: string | null; // 5 Dec; older databases don't have it
};

// One problem the audit found. "hard" means the evidence is a number or a
// clear yes/no fact from a tool (the quality gate needs at least one).
export type Finding = {
  problem: string;
  evidence: string;
  source: string;
  hard: boolean;
  // Slow sites: Google's own fixes and how many seconds each could save.
  fixes?: { fix: string; seconds: number }[];
};

export type PitchStatus =
  | "draft"
  | "approved"
  | "sent"
  | "opened"
  | "replied"
  | "declined"
  | "skipped";

// The seven columns of the pipeline board (docs/06-blueprint.md, screen 4).
export type Stage =
  | "found"
  | "audited"
  | "needs_approval"
  | "sent"
  | "opened"
  | "replied"
  | "skipped";

export type LeadCard = {
  key: string;
  companyName: string;
  sector: string | null;
  city: string | null;
  website: string | null;
  stage: Stage;
  pitchId: string | null;
  topProblem: string | null;
  skipReason: string | null;
  // How weak their website is (lib/maps-parse.ts weakness): weakest first.
  weakness?: number;
  // A follow-up is waiting for Approve (7 Dec): counts as "Needs you".
  followUpDue?: boolean;
};

export type PitchDetail = {
  id: string;
  status: PitchStatus;
  pitchType: "audit" | "generic";
  pageSlug: string | null;
  fixUrl: string | null;
  emailSubject: string;
  emailBody: string;
  personalLine: string;
  company: { name: string; website: string | null; sector: string | null; city: string | null };
  contact: { name: string | null; role: string | null; email: string | null; source: string | null } | null;
  findings: Finding[];
  // After the first email (7 Dec): the next follow-up and its draft.
  thread?: {
    followUp: import("./follow-ups").FollowUpState;
    draft: { subject: string; body: string } | null;
    stopped: boolean;
    answers: number;
  };
};

// What the public company page needs (screen 7).
export type CompanyPageData = {
  slug: string;
  student: { name: string; city: string | null; bio: string | null; photoUrl: string | null; email: string | null; phone: string | null };
  company: { name: string; city: string | null };
  findings: Finding[];
  newSite: boolean; // no working website, so the student made a new one
  fixes: string[]; // what the new home page fixes, in plain words (new sites only)
  previewUrl: string | null; // the new home page (step 6, new sites only)
  projects: { title: string; oneLine: string | null; link: string | null; skillTag: string | null }[];
  frames?: { frames: import("./frames").Frame[]; loadSeconds: number | null } | null;
};
