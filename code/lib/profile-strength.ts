// How complete a student's profile is, as a % and the one next step.
// Shown on Home: people finish a bar they can see (like LinkedIn's
// "profile strength"). Plain rules only, so tests can use it.
import type { Student } from "./types";

type ResumeLike = { summary?: string; skills?: unknown[]; projects?: unknown[]; experience?: unknown[]; education?: unknown[] };

export type ProfileStrength = { percent: number; next: { label: string; href: string } | null };

export function profileStrength(student: Student | null, projectCount: number): ProfileStrength {
  const resume = (student?.resume ?? {}) as ResumeLike;
  const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim().length > 0 : Boolean(v));
  const steps: { done: boolean; label: string; href: string }[] = [
    { done: filled(student?.name), label: "Add your name", href: "/profile" },
    { done: filled(student?.photo_url), label: "Add a photo", href: "/profile" },
    { done: filled(student?.bio) || filled(resume.summary), label: "Write a short summary about you", href: "/profile" },
    { done: filled(student?.city), label: "Add your city", href: "/profile" },
    { done: filled(resume.skills) || filled(student?.skill_types), label: "Add your skills", href: "/profile/resume" },
    { done: projectCount > 0 || filled(resume.projects), label: "Add a past project", href: "/profile" },
    { done: filled(resume.experience) || filled(resume.education), label: "Add your education or experience", href: "/profile/resume" },
  ];
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  return { percent: Math.round((done / steps.length) * 100), next: next ? { label: next.label, href: next.href } : null };
}
