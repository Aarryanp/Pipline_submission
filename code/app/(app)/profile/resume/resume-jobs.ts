// Resume jobs that keep going when you leave the page (6 Dec).
//
// Reading an uploaded PDF and "Improve with AI" each take 5 to 30 seconds.
// They used to live inside the Resume screen, so opening another page could
// lose the result before it was saved. Now they run here, outside the
// screen: the result is saved as soon as it's ready, Pip tells you wherever
// you are, and the Resume screen shows the pop-up (once) when you're there.
// Nothing is kept after a full page reload.

import { prioritySkills, type Resume } from "@/lib/resume";
import { pipNotice } from "@/lib/pip-notice";
import { improveResume, saveResume, type ResumeResult } from "./actions";

export type JobDialog = { kind: "upload" | "improve"; r: Resume; saved: ResumeResult; message?: string; report?: ResumeResult["report"] };
export type JobState = { running: "upload" | "improve" | null; dialog: JobDialog | null; error: string | null };

let state: JobState = { running: null, dialog: null, error: null };
// How many Resume screens are showing right now (0 or 1). When the last one
// is hidden (you opened another page), the pop-up counts as seen. A screen
// swapped for a fresh copy of itself (new data) is not "leaving".
let views = 0;
const listeners = new Set<() => void>();

function put(next: Partial<JobState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export const jobs = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  get: () => state,
  // The pop-up was seen (or its screen was left): don't show it again.
  dismiss: () => {
    if (state.dialog) put({ dialog: null });
  },
  fail: (message: string) => put({ error: message }),
  viewShown: () => {
    views++;
  },
  viewHidden: () => {
    views--;
    setTimeout(() => {
      if (views <= 0 && state.dialog) put({ dialog: null });
    }, 0);
  },
  replaceSaved: (saved: ResumeResult) => {
    if (state.dialog) put({ dialog: { ...state.dialog, saved } });
  },
};

// Did the skills or wanted roles change (so Opportunities re-matches)?
const matchKey = (r: Resume) => JSON.stringify([prioritySkills(r), r.wants]);

// Read a PDF, then save it (and fill the Profile from it). `refresh` reloads
// the screen's data afterwards; it works even if you've left the screen.
export async function startUpload(file: File, current: Resume, refresh: () => void) {
  if (state.running) return;
  if (file.type && file.type !== "application/pdf") return put({ error: "Upload your resume as a PDF." });
  if (file.size > 4 * 1024 * 1024) return put({ error: "That PDF is over 4 MB. Export a smaller one." });
  put({ running: "upload", error: null, dialog: null });
  try {
    const body = new FormData();
    body.append("file", file);
    body.append("current", JSON.stringify(current));
    const res = await fetch("/api/resume/import", { method: "POST", body, signal: AbortSignal.timeout(75_000) });
    const out: { ok?: boolean; message?: string; resume?: Resume } = await res.json().catch(() => ({}));
    if (!out.ok || !out.resume) {
      return put({ running: null, error: out.message ?? (res.status === 504 ? "Reading took too long. Try again in a minute." : `The upload didn't work (error ${res.status}). Try again.`) });
    }
    const saved = await saveResume(out.resume, matchKey(out.resume) !== matchKey(current), true).catch((): ResumeResult => ({ ok: false, message: "Couldn't reach the server to save it. Check your connection." }));
    put({ running: null, dialog: { kind: "upload", r: out.resume, saved } });
    pipNotice({ title: "Your resume is read", text: saved.ok ? "It's saved, and Opportunities now match your skills." : "I read it, but it isn't saved yet. Open Resume to try again.", href: "/profile/resume", action: "See it" });
    refresh();
  } catch (e) {
    put({ running: null, error: e instanceof Error && e.name === "TimeoutError" ? "Reading took too long. Try again in a minute." : "The upload didn't work. Check your connection and try again." });
  }
}

// Improve with AI, then save the result.
export async function startImprove(current: Resume, name: string, refresh: () => void) {
  if (state.running) return;
  put({ running: "improve", error: null, dialog: null });
  try {
    const res = await improveResume(current, name);
    if (!res.ok || !res.resume) return put({ running: null, error: res.message });
    const saved = await saveResume(res.resume, matchKey(res.resume) !== matchKey(current)).catch((): ResumeResult => ({ ok: false, message: "Couldn't reach the server to save it. Check your connection." }));
    put({ running: null, dialog: { kind: "improve", r: res.resume, saved, message: res.message, report: res.report } });
    pipNotice({ title: "Your improved resume is ready", text: "Have a look before you send it anywhere.", href: "/profile/resume", action: "See it" });
    refresh();
  } catch {
    put({ running: null, error: "Improving didn't finish. Check your connection and try again." });
  }
}
