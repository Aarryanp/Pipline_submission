"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { PipFigure } from "@/components/pip/pip-figure";
import { AT_ONCE, run } from "@/app/(app)/search/run-store";
import { runProgress, steady } from "@/app/(app)/search/progress";
import { jobs } from "@/app/(app)/profile/resume/resume-jobs";
import { bgJobs } from "@/lib/bg-jobs";

// A small pill at the bottom of every page while a long job runs somewhere
// else (6 Dec: "we should be able to visit the whole app and website without
// it pausing… and all other jobs"). Finding businesses, reading or improving
// your resume, joining an event and reading its brief, checking an entry or a
// company, Update from resume, Check it now and sending an email keep going
// while you browse; this shows they're still working and takes you
// back to them. Hidden on the job's own screen. Pip says when each is done.
export function BackgroundJobs() {
  const path = usePathname();
  const search = useSyncExternalStore(run.subscribe, run.get, run.get);
  const resume = useSyncExternalStore(jobs.subscribe, jobs.get, jobs.get);
  const others = useSyncExternalStore(bgJobs.subscribe, bgJobs.list, bgJobs.list);
  // Ticks every 2 s while a search runs, so its percent keeps moving.
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!search.running) return;
    const t = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(t);
  }, [search.running]);

  const items: { key: string; href: string; text: string }[] = [];
  if (search.running && !search.example && path !== "/search" && !(path === "/pipeline" && !search.leads?.length)) {
    const total = search.leads?.length ?? 0;
    const done = search.leads?.filter((l) => l.status === "done" || l.status === "error").length ?? 0;
    // The same estimate as the progress bar on the Find screen (updates as each step lands).
    const pct = steady(search.startedAt ?? 0, runProgress(search, now || (search.startedAt ?? 0), AT_ONCE).percent);
    items.push({ key: "search", href: "/search", text: total ? `Checking businesses · ${done}/${total} · ${pct}%` : `Finding businesses · ${pct}%` });
  }
  if (resume.running && path !== "/profile/resume") items.push({ key: "resume", href: "/profile/resume", text: resume.running === "upload" ? "Reading your resume…" : "Improving your resume…" });
  for (const j of others) if (j.running && path !== j.href.split("?")[0]) items.push({ key: j.key, href: j.href, text: j.label });
  const onFindScreen = path === "/search" || (path === "/pipeline" && !search.leads?.length);
  const tip = search.running && !search.example && onFindScreen ? <FindTip run={search.startedAt ?? 0} mins={Math.max(1, Math.round((runProgress(search, search.startedAt ?? 0, AT_ONCE).secondsLeft ?? 240) / 60))} /> : null;
  if (!items.length) return tip;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-40 flex flex-col items-center gap-2 px-4 lg:inset-x-auto lg:bottom-5 lg:left-5 lg:items-start lg:px-0">
      {items.map((it) => (
        <Link
          key={it.key}
          href={it.href}
          className="pp-pop-in pointer-events-auto flex items-center gap-2 rounded-full bg-foreground px-3.5 py-2 text-[13px] font-semibold text-background shadow-[0_10px_30px_-10px_rgb(0_0_0/0.45)]"
        >
          <Loader2 className="size-4 animate-spin" />
          {it.text}
          <span className="font-normal opacity-70">· see it</span>
        </Link>
      ))}
    </div>
  );
}

// 8 Dec (Aarryan): when a Find run starts, a small note in the corner says
// how long it takes and that you don't have to wait on this screen. Pip
// pops up with the result when it's done (lib/pip-notice.ts, "done:" ids).
// Shown once per run, gone after 15 s or when you close it.
const closedRuns = new Set<number>();
function FindTip({ run, mins }: { run: number; mins: number }) {
  const [, force] = useState(0);
  const [shownMins] = useState(mins);
  useEffect(() => {
    if (closedRuns.has(run)) return;
    const t = setTimeout(() => (closedRuns.add(run), force((n) => n + 1)), 15_000);
    return () => clearTimeout(t);
  }, [run]);
  if (!run || closedRuns.has(run)) return null;
  return (
    <div role="status" className="pp-pop-in fixed bottom-[calc(env(safe-area-inset-bottom)+5rem)] left-4 z-40 flex max-w-[calc(100%-7rem)] items-start gap-2.5 rounded-2xl border border-border bg-card py-3 pr-2 pl-3 text-[13px] shadow-[0_10px_30px_-10px_rgb(0_0_0/0.35)] sm:max-w-sm lg:bottom-5 lg:left-5">
      <span className="-mt-1 shrink-0"><PipFigure mood="wave" size={34} /></span>
      <p className="min-w-0 flex-1 leading-snug">
        <span className="block font-semibold">This takes about {shownMins} min.</span>
        <span className="text-muted-foreground">No need to wait here. Look around or do something else, it keeps going. Pip will tell you when it&apos;s done.</span>
      </p>
      <button type="button" aria-label="Close" onClick={() => (closedRuns.add(run), force((n) => n + 1))} className="press -mt-1 rounded-full p-1.5 text-muted-foreground hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}
