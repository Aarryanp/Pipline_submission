"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { atsChecks, prioritySkills, type Resume } from "@/lib/resume";
import { cn } from "@/lib/utils";
import { Mark } from "@/components/mark";
import { saveResume, type ResumeResult } from "./actions";

// Pieces shared by Profile > Resume (the resume as it reads) and
// Profile > Resume > Edit (the whole resume, editable).

export type Status = "idle" | "dirty" | "saving" | "saved" | "error";

const noop = () => () => {};

// The skills and roles matching uses, as one string, to tell when they change.
const matchKey = (r: Resume) => JSON.stringify([prioritySkills(r), r.wants]);

// Holds the resume and saves it: on its own a moment after each edit, or
// straight away (upload, Improve with AI). Saves go one after another, so an
// older save can never land after a newer one.
export function useResumeSaver(initial: Resume, signedIn: boolean) {
  const [r, setR] = useState<Resume>(initial);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef(false); // an edit waiting for its save
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const savedMatch = useRef(matchKey(initial));

  const saveNow = (snapshot: Resume, quiet = false, fromUpload = false): Promise<ResumeResult> => {
    clearTimeout(timer.current);
    pending.current = false;
    setStatus("saving");
    const skillsChanged = matchKey(snapshot) !== savedMatch.current;
    const job = queue.current.then(
      () => saveResume(snapshot, skillsChanged, fromUpload),
      () => saveResume(snapshot, skillsChanged, fromUpload),
    );
    queue.current = job.catch(() => null);
    return job
      .catch((): ResumeResult => ({ ok: false, message: "Couldn't reach the server. Check your connection." }))
      .then((res) => {
        if (latest.current === snapshot) {
          setStatus(res.ok ? "saved" : "error");
          setError(res.ok ? null : res.message);
        }
        if (res.ok) {
          const key = matchKey(snapshot);
          if (key !== savedMatch.current && !quiet) {
            const top = prioritySkills(snapshot).slice(0, 3);
            setToast(top.length ? `Saved. Opportunities now match ${top.join(", ")} first. New listings for them can take about a minute.` : "Saved. Opportunities now use these skills.");
          }
          savedMatch.current = key;
        }
        return res;
      });
  };

  // Every edit goes through here: show it, then save a moment after typing stops.
  const change = (fn: (p: Resume) => Resume) => {
    const next = fn(latest.current);
    latest.current = next;
    setR(next);
    if (!signedIn) return;
    pending.current = true;
    setStatus("dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveNow(latest.current), 1200);
  };
  const set = <K extends keyof Resume>(k: K, v: Resume[K]) => change((p) => ({ ...p, [k]: v }));

  // Replace the whole resume (upload or AI) and save it straight away.
  // fromUpload: also fill the Profile from it.
  const replaceAndSave = (next: Resume, fromUpload = false) => {
    latest.current = next;
    setR(next);
    return saveNow(next, true, fromUpload);
  };

  // Save anything still waiting (or that failed), then say how it went.
  // null: there was nothing left to save.
  const flush = async (): Promise<ResumeResult | null> => {
    if (!signedIn) return null;
    if (pending.current || status === "error") return saveNow(latest.current);
    await queue.current;
    return null;
  };

  // Don't let the tab close on an edit that hasn't saved yet.
  useEffect(() => {
    if (status !== "dirty" && status !== "saving") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  return { r, latest, status, error, toast, saveNow, change, set, replaceAndSave, flush };
}

// "Saved", "Saving…", or what went wrong, in the bar above the page.
export function SaveStatus({ status, error, signedIn, idle, onRetry }: { status: Status; error: string | null; signedIn: boolean; idle: string; onRetry: () => void }) {
  const base = "inline-flex items-center gap-1.5 text-sm";
  if (!signedIn) return <span className={cn(base, "text-muted-foreground")}>Example resume. Sign in to keep yours.</span>;
  if (status === "saving" || status === "dirty")
    return (
      <span className={cn(base, "text-muted-foreground")} role="status">
        <Loader2 className="size-3.5 animate-spin" /> Saving…
      </span>
    );
  if (status === "error")
    return (
      <span className={cn(base, "text-destructive")} role="alert">
        <AlertCircle className="size-4" /> {error ?? "Not saved."}
        <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-4">
          Try again
        </button>
      </span>
    );
  if (status === "saved")
    return (
      // Fades away after a few seconds, so it doesn't sit there forever.
      <span className={cn(base, "pp-fade-later text-ok-ink")} role="status">
        <Check className="size-4" strokeWidth={2.5} /> Saved
      </span>
    );
  return idle ? <span className={cn(base, "text-muted-foreground")}>{idle}</span> : null;
}

// The ATS check: beside the resume on a laptop, under it on a phone.
export function AtsPanel({ r, name, signedIn, children }: { r: Resume; name: string; signedIn: boolean; children?: React.ReactNode }) {
  const checks = atsChecks(r, name);
  const passed = checks.filter((c) => c.ok).length;
  return (
    <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-24">
      <section className="rounded-card border border-border bg-card p-5">
        <h3 className="mb-3 flex items-baseline justify-between text-sm font-bold">
          ATS check <Mark className="tabular-nums">{passed} of {checks.length}</Mark>
        </h3>
        <ol className="route">
          {checks.map((c) => (
            <li key={c.label} className={cn("stop text-sm", c.ok ? "is-ok" : "is-bad")}>
              <span className="dot" />
              <span>
                <span className="font-semibold">{c.label}</span>
                {!c.ok && c.tip && <span className="block text-xs text-muted-foreground">{c.tip}</span>}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-muted-foreground">
          {signedIn
            ? "Improve with AI reads your portfolio or GitHub link and fixes what fails here. Real numbers are yours to add."
            : "Sign in to save your resume and improve it with AI. You can still edit and download this example."}
        </p>
      </section>
      {children}
    </aside>
  );
}

// "Saved. Opportunities now match …" for a few seconds after skills change.
export function SavedToast({ toast }: { toast: string | null }) {
  if (!toast) return null;
  return (
    <div role="status" className="pp-rise fixed inset-x-4 bottom-28 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-foreground px-4 py-3 text-sm text-background shadow-[0_16px_40px_-16px_rgb(0_0_0/0.5)] lg:bottom-8">
      <Check className="size-4 shrink-0" strokeWidth={3} />
      <span className="flex-1">{toast}</span>
      <Link href="/opportunities" className="shrink-0 font-semibold underline underline-offset-4">
        See them
      </Link>
    </div>
  );
}

// The copy that prints (Download PDF): straight under <body>, so nothing else
// on the page comes along.
export function PrintCopy({ r, name }: { r: Resume; name: string }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return null;
  return createPortal(
    <div className="print-resume">
      <ResumeSheet r={r} name={name} />
    </div>,
    document.body,
  );
}

// The resume itself as it prints, in the standard one-column layout that
// recruiters and ATS software expect: name and contact line centred at the
// top, then plain headings with a rule under each. Students (education still
// in progress) get Education first, then Experience, Projects and Skills;
// others get Experience first and Education near the end. Each entry: the
// place in bold on the left, its dates on the right, the role in italics
// under it, then bullet points.
export function ResumeSheet({ r, name }: { r: Resume; name: string }) {
  const contact = [r.email, r.phone, r.location, ...r.links.filter(Boolean).map((l) => l.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))].filter(Boolean);
  const known = r.skills.filter((s) => s.level !== "learning").map((s) => s.name);
  const learning = r.skills.filter((s) => s.level === "learning").map((s) => s.name);
  const student = r.education.some((e) => /expected|present|now|current|pursuing/i.test(e.dates + e.degree) || Number(e.dates.match(/(20\d\d)\D*$/)?.[1] ?? 0) >= new Date().getFullYear());

  const education = r.education.some((e) => e.school || e.degree) && (
    <PrintSection key="edu" title="Education">
      {r.education.map((e, i) => (
        <Entry key={i} place={e.school} dates={e.dates} role={[e.degree, e.detail].filter(Boolean).join(" · ")} />
      ))}
    </PrintSection>
  );
  const experience = r.experience.length > 0 && (
    <PrintSection key="exp" title="Experience">
      {r.experience.map((e, i) => (
        <Entry key={i} place={e.org || e.role} dates={e.dates} role={e.org ? e.role : ""} points={e.points} />
      ))}
    </PrintSection>
  );
  const projects = r.projects.length > 0 && (
    <PrintSection key="proj" title="Projects">
      {r.projects.map((p, i) => (
        <Entry key={i} place={p.name} link={p.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} points={p.points} />
      ))}
    </PrintSection>
  );
  const skills = r.skills.length > 0 && (
    <PrintSection key="skills" title="Skills">
      {known.length > 0 && (
        <p>
          <b>Skills:</b> {known.join(", ")}
        </p>
      )}
      {learning.length > 0 && (
        <p>
          <b>Learning:</b> {learning.join(", ")}
        </p>
      )}
    </PrintSection>
  );
  const order = student ? [education, experience, projects, skills] : [experience, projects, skills, education];

  return (
    <div className="resume-sheet font-[Arial,Helvetica,sans-serif] text-[13.5px] leading-[1.45] text-black sm:text-[12.5px] sm:leading-[1.35]">
      <header className="text-center">
        <h1 className="text-[24px] font-bold leading-tight tracking-[0.01em]">{name || "Your name"}</h1>
        {r.headline && <p className="mt-0.5 text-[13px]">{r.headline}</p>}
        {contact.length > 0 && <p className="mt-1 text-[12.5px] sm:text-[11.5px]">{contact.join("  |  ")}</p>}
      </header>
      {r.summary && (
        <PrintSection title="Summary">
          <p>{r.summary}</p>
        </PrintSection>
      )}
      {order}
      {r.achievements.some((a) => a.trim()) && (
        <PrintSection title="Achievements">
          <Bullets points={r.achievements} />
        </PrintSection>
      )}
    </div>
  );
}

// One job, project or school: place and dates on one line, the role in
// italics under it, then the points.
function Entry({ place, dates, role, link, points }: { place: string; dates?: string; role?: string; link?: string; points?: string[] }) {
  return (
    <div className="mb-2 break-inside-avoid last:mb-0">
      <p className="flex flex-col sm:flex-row sm:justify-between sm:gap-3">
        <span>
          <b>{place}</b>
          {link && <span> | {link}</span>}
        </span>
        {dates && <span className="shrink-0">{dates}</span>}
      </p>
      {role && <p className="italic">{role}</p>}
      {points && <Bullets points={points} />}
    </div>
  );
}

function PrintSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 sm:mt-3.5">
      <h2 className="mb-2 border-b border-black pb-0.5 text-[13px] sm:mb-1.5 sm:text-[12.5px] font-bold uppercase tracking-[0.08em]">{title}</h2>
      {children}
    </section>
  );
}

function Bullets({ points }: { points: string[] }) {
  const list = points.filter((p) => p.trim());
  if (!list.length) return null;
  return (
    <ul className="list-disc pl-5">
      {list.map((p, i) => (
        <li key={i}>{p}</li>
      ))}
    </ul>
  );
}
