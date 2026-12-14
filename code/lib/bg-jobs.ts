"use client";

import { useSyncExternalStore } from "react";
import { pipNotice } from "@/lib/pip-notice";

// Any slow job you start keeps going when you open another page (6 Dec:
// "we should be able to visit the whole app and website without it pausing
// … and all other jobs").
//
// The job (a server call) runs here, outside the screen that started it.
// The server finishes it either way; this keeps its answer, so the screen
// shows it when you come back, and Pip tells you it's done if you're
// somewhere else by then. The bottom pill (components/background-jobs.tsx)
// lists what's still running. Find businesses and resume reading have their
// own stores (search/run-store.ts, resume-jobs.ts) with more steps to show.

export type Job = { key: string; label: string; href: string; running: boolean; result?: unknown; error?: string };
type Done<T> = (r: T) => { title: string; text: string; href?: string; action?: string } | null;

let jobs: Job[] = [];
const listeners = new Set<() => void>();
const put = (next: Job[]) => {
  jobs = next;
  listeners.forEach((l) => l());
};
const set = (key: string, change: Partial<Job>) => put(jobs.map((j) => (j.key === key ? { ...j, ...change } : j)));

export const bgJobs = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  list: () => jobs,
};

// Start a job (once: pressing again while it runs does nothing). `done` says
// what Pip tells you when it finishes on a page other than `href`.
export async function runJob<T>(key: string, meta: { label: string; href: string; done?: Done<T> }, work: () => Promise<T>): Promise<T | undefined> {
  if (jobs.some((j) => j.key === key && j.running)) return undefined;
  put([...jobs.filter((j) => j.key !== key), { key, label: meta.label, href: meta.href, running: true }]);
  try {
    const r = await work();
    set(key, { running: false, result: r });
    const n = meta.done?.(r);
    if (n && typeof window !== "undefined" && location.pathname !== (n.href ?? meta.href)) pipNotice({ title: n.title, text: n.text, href: n.href ?? meta.href, action: n.action ?? "See it" });
    return r;
  } catch (e) {
    const error = e instanceof Error && !/fetch|load failed|network/i.test(e.message) ? e.message : "The connection dropped. The server may still finish it; check again in a minute.";
    set(key, { running: false, error });
    if (typeof window !== "undefined" && location.pathname !== meta.href) pipNotice({ title: `${meta.label.replace(/…$/, "")} didn't finish`, text: error, href: meta.href, action: "See it" });
    return undefined;
  }
}

// The job's state for a screen: running, and its answer once it's back.
export function useJob<T = unknown>(key: string): { running: boolean; result?: T; error?: string } {
  const all = useSyncExternalStore(bgJobs.subscribe, bgJobs.list, bgJobs.list);
  const j = all.find((x) => x.key === key);
  return { running: Boolean(j?.running), result: j?.result as T | undefined, error: j?.error };
}

// Forget a finished job's answer (the screen has shown it).
export function clearJob(key: string) {
  if (jobs.some((j) => j.key === key && !j.running)) put(jobs.filter((j) => j.key !== key));
}
