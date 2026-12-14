"use client";

import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Download, FileUp, Loader2, PenLine, Sparkles } from "lucide-react";
import { prioritySkills, type Resume } from "@/lib/resume";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Mark } from "@/components/mark";
import { jobs, startImprove, startUpload, type JobDialog } from "./resume-jobs";
import { AtsPanel, PrintCopy, ResumeSheet, SaveStatus, SavedToast, useResumeSaver } from "./resume-parts";

type Dialog = JobDialog;

// Profile > Resume: the resume as it reads, laid out like the real document
// (no boxes to type in). Upload comes first the first time; once a PDF has
// been read, "Upload a newer resume" sits under the ATS check. Under the resume: Download PDF
// and Improve with AI. Beside it: the ATS check. Edit opens the whole resume
// on its own page (/profile/resume/edit).
export function ResumeView({ initial, name, fresh, signedIn }: { initial: Resume; name: string; fresh: boolean; signedIn: boolean }) {
  const { r, status, error, toast, saveNow, latest } = useResumeSaver(initial, signedIn);
  const router = useRouter();
  // Upload and Improve with AI run outside this screen (resume-jobs.ts), so
  // they finish and save even if you open another page meanwhile.
  const job = useSyncExternalStore(jobs.subscribe, jobs.get, jobs.get);
  const reading = job.running === "upload";
  const improving = job.running === "improve";
  const busy = !!job.running;
  const dialog = job.dialog;
  const aiError = job.error;
  // The app keeps a screen you leave alive for a while, so the pop-up used
  // to come back after a visit to Opportunities. Leaving the screen counts
  // as having seen it, so it shows once only.
  useLayoutEffect(() => {
    jobs.viewShown();
    return jobs.viewHidden;
  }, []);

  const refresh = () => router.refresh();
  const improve = () => void startImprove(latest.current, name, refresh);
  const upload: UploadProps = { signedIn, onFile: (f) => void startUpload(f, latest.current, refresh) };

  // Parts with nothing in them yet, named under the page.
  const missing = [!r.summary.trim() && "summary", !r.experience.length && "experience", !r.projects.length && "projects", !r.education.some((e) => e.school || e.degree) && "education"].filter(Boolean) as string[];
  const idle = !signedIn ? "" : fresh ? "Started from your profile." : "";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        {/* 1. Upload, first. */}
        {/* First time: the upload box comes first. After that it waits
            under the ATS check, out of the way. */}
        {reading ? <ReadingSteps /> : !r.importedAt && <UploadDrop {...upload} />}
        {aiError && (
          <p className="flex items-center gap-2 text-sm text-destructive" role="alert">
            <AlertCircle className="size-4 shrink-0" /> {aiError}
          </p>
        )}

        {/* 2. The resume, as it reads. */}
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[17px] font-bold">Your resume</h2>
          <SaveStatus status={status} error={error} signedIn={signedIn} idle={idle} onRetry={() => void saveNow(latest.current)} />
          <Link href="/profile/resume/edit" className={cn(buttonVariants({ size: "sm" }), "ml-auto", busy && "pointer-events-none opacity-50")} aria-disabled={busy}>
            <PenLine /> Edit
          </Link>
        </div>
        <article aria-busy={busy} className={cn("rounded-2xl bg-white px-4 py-6 shadow-card transition-opacity sm:px-10 sm:py-10", busy && "opacity-60")}>
          <ResumeSheet r={r} name={name} />
          {missing.length > 0 && (
            <p className="mt-6 rounded-lg bg-black/[0.04] px-3 py-2 font-sans text-[12.5px] text-black/60">
              Nothing under {listOf(missing)} yet. Press Edit to add {missing.length === 1 ? "it" : "them"}, or upload your PDF above.
            </p>
          )}
        </article>

        {/* 3. Under the resume: what to do with it. */}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Download /> Download PDF
          </Button>
          <Button onClick={improve} disabled={!signedIn || busy}>
            {improving ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {improving ? "Improving…" : "Improve with AI"}
          </Button>
        </div>
        {improving && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" /> Reading your links and fixing what the ATS check flags. About 20 seconds.
          </p>
        )}
      </div>

      <AtsPanel r={r} name={name} signedIn={signedIn}>
        {r.importedAt && !reading && <UploadAgain {...upload} importedAt={r.importedAt} />}
      </AtsPanel>

      {dialog && <DoneDialog d={dialog} onClose={jobs.dismiss} onRetry={() => void saveNow(dialog.r).then((saved) => jobs.replaceSaved(saved))} />}
      <SavedToast toast={toast} />
      <PrintCopy r={r} name={name} />
    </div>
  );
}

const listOf = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

// ---- Upload: a PDF is read by Gemini and fills in the page, then it's saved. ----

const READ_STEPS = ["Opening your PDF", "Finding your skills", "Reading your experience and projects", "Picking up your education", "Filling in your resume"];

type UploadProps = { signedIn: boolean; onFile: (f: File) => void };

// Checks you're signed in, then hands the PDF to the job (resume-jobs.ts),
// which sends it to the server for Gemini to read, then saves it.
function useUpload({ signedIn, onFile }: UploadProps) {
  return (file: File) => (signedIn ? onFile(file) : jobs.fail("Sign in to upload your resume."));
}

function FileInput({ onFile }: { onFile: (f: File) => void }) {
  return (
    <input
      type="file"
      accept="application/pdf"
      className="sr-only"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onFile(f);
        e.target.value = "";
      }}
    />
  );
}

// Already uploaded once: a slimmer box to upload a newer one.
function UploadAgain({ importedAt, ...props }: UploadProps & { importedAt: string }) {
  const run = useUpload(props);
  const day = new Date(importedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    // Sits in the narrow column under the ATS check, so it stacks: what it
    // is on top, one full-width button below.
    <label data-tour="resume-upload" className="flex cursor-pointer flex-col gap-3 rounded-card border border-border bg-card p-5 transition-colors hover:border-foreground/30">
      <span className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
          <FileUp className="size-[18px]" />
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-bold">Upload a newer resume</span>
          <span className="block text-[13px] text-muted-foreground" suppressHydrationWarning>
            Last read {day}
          </span>
        </span>
      </span>
      <span className="text-[13px] leading-snug text-muted-foreground">A new PDF replaces this resume and updates your Profile.</span>
      <span className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
        <FileUp /> Choose PDF
      </span>
      <FileInput onFile={(f) => void run(f)} />
    </label>
  );
}

// Never uploaded: the big drop box above the page.
function UploadDrop(props: UploadProps) {
  const run = useUpload(props);
  const [drag, setDrag] = useState(false);
  return (
    <label
      data-tour="resume-upload"
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void run(f);
      }}
      className={cn("flex cursor-pointer items-center gap-4 rounded-card border-2 border-dashed border-border bg-card p-5 transition-colors hover:border-foreground/30", drag && "border-foreground/50 bg-muted")}
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mark text-on-mark">
        <FileUp className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold">Upload your resume (PDF)</span>
        <span className="block text-sm text-muted-foreground">We fill in your resume below from it and save it. Or drop the file here.</span>
      </span>
      <FileInput onFile={(f) => void run(f)} />
    </label>
  );
}

// While Gemini reads the PDF: the steps and a bar that fills as they go.
function ReadingSteps() {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setAt((i) => Math.min(i + 1, READ_STEPS.length - 1)), 4500);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="rounded-card border border-border bg-card p-5" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">{READ_STEPS[at]}…</p>
          <p className="text-sm text-muted-foreground">This usually takes under half a minute. You can stay on this page.</p>
        </div>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-foreground transition-[width] duration-700" style={{ width: `${((at + 1) / READ_STEPS.length) * 90}%` }} />
      </div>
    </div>
  );
}

// The pop-up after an upload or Improve with AI: what changed, that it's
// saved, and which skills Opportunities now use.
function DoneDialog({ d, onClose, onRetry }: { d: Dialog; onClose: () => void; onRetry: () => void }) {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const skills = prioritySkills(d.r).slice(0, 5);
  const ok = d.saved.ok;
  const rows =
    d.kind === "upload"
      ? [n(d.r.skills.length, "skill", "skills"), n(d.r.experience.length, "job or internship", "jobs and internships"), n(d.r.projects.length, "project", "projects"), n(d.r.education.length, "school", "schools")]
      : [];
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="done-title"
        className="pp-rise w-full max-w-md rounded-card bg-card p-6 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <span className={cn("flex size-11 items-center justify-center rounded-full", ok ? "bg-ok-soft text-ok-ink" : "bg-destructive/10 text-destructive")}>
          {ok ? <Check className="size-6" strokeWidth={2.5} /> : <AlertCircle className="size-6" />}
        </span>
        <h2 id="done-title" className="mt-4 text-xl font-bold tracking-tight">
          {d.kind === "upload" ? (ok ? "Your resume is read and saved" : "Read, but not saved yet") : ok ? "Resume improved and saved" : "Improved, but not saved yet"}
        </h2>
        {d.kind === "upload" ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">Here&apos;s what changed. Everything is already saved.</p>
            <ul className="mt-3 flex flex-col gap-1.5">
              {rows.map((t) => (
                <li key={t} className="flex items-center gap-2 text-[15px]">
                  <Check className="size-4 text-ok-ink" strokeWidth={3} /> {t}
                </li>
              ))}
            </ul>
            {d.saved.profile && d.saved.profile.length > 0 && (
              <p className="mt-3 text-sm text-muted-foreground">
                Also added to your Profile: <span className="font-semibold text-foreground">{d.saved.profile.join(", ")}</span>. Anything you had already written stays as it was.
              </p>
            )}
          </>
        ) : (
          d.report && (
            <div className="mt-3">
              <p className="text-[15px]">
                ATS check: <Mark className="tabular-nums">{d.report.after} of {d.report.total}</Mark> pass{d.report.after > d.report.before ? ` (was ${d.report.before})` : ""}.
              </p>
              {d.report.still.length > 0 && (
                <div className="mt-2 rounded-xl bg-muted p-3 text-sm">
                  <p className="font-semibold">Still for you to add (AI can&apos;t make these up):</p>
                  <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                    {d.report.still.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )
        )}
        {ok ? (
          skills.length > 0 && (
            <p className="mt-4 rounded-xl bg-muted p-3 text-sm">
              <span className="font-semibold">Opportunities are updated for your skills</span>, starting with <span className="font-semibold">{skills.join(", ")}</span>. New listings for them can take about a minute to show up.
            </p>
          )
        ) : (
          <p className="mt-4 text-sm text-destructive">{d.saved.message}</p>
        )}
        {/* Everything is saved already, so the only button just closes it. */}
        <div className="mt-5 flex flex-wrap gap-2">
          {ok ? (
            <Button onClick={onClose} className="flex-1" autoFocus>
              Got it
            </Button>
          ) : (
            <>
              <Button onClick={onRetry} className="flex-1" autoFocus>
                Try saving again
              </Button>
              <Button variant="outline" onClick={onClose} className="flex-1">
                Close
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
