// A Find businesses run that keeps going when you leave the page (6 Dec:
// "while one screen is working… we should be able to visit the whole app
// and website without it pausing").
//
// The run used to live inside the search screen, so it depended on that
// screen staying open. Now it lives here, outside any screen: you can open
// Home, Opportunities, Profile or the welcome page, and it carries on.
// Coming back shows the run where it is now, and Pip tells you when it's
// done, wherever you are. Each business is also checked on the server, which
// finishes it even if this page is closed; a full reload only stops the
// businesses that hadn't started yet (Clients shows "Check it now" on those).

import { pipNotice } from "@/lib/pip-notice";

export type Step = { step: string; label: string; detail?: string; ok: boolean; value?: number; screenshot?: string | null };
export type Result = { stage: "skipped" | "audited" | "needs_approval"; topProblem: string | null; note: string };
// startedAt/endedAt: when this business's check began and finished, so the
// progress bar can learn how long a check takes on this run (progress.ts).
export type Lead = { id: string; name: string; website: string | null; status: "waiting" | "running" | "done" | "error"; steps: Step[]; result?: Result; error?: string; shot?: string | null; wait?: string; startedAt?: number; endedAt?: number };
export type Form = { offers: string[]; sector: string; city: string; count: number };
// finding: what the agent is doing before the businesses are picked (live steps).
// startedAt / findSecs: when the run began and how long finding took, for the
// progress bar's time estimate.
export type RunState = { form: Form; leads: Lead[] | null; note: string | null; error: string | null; running: boolean; example: boolean; finding: { steps: string[]; startedAt: number } | null; startedAt?: number; findSecs?: number };

export const AT_ONCE = 2; // 6 Dec: 3 at once made Olostep say "too many calls"

let state: RunState = { form: { offers: ["websites"], sector: "All types", city: "Nagpur", count: 6 }, leads: null, note: null, error: null, running: false, example: false, finding: null };
let runId = 0;
let searchId = "";
let skills: string[] = [];
const listeners = new Set<() => void>();

function put(next: Partial<RunState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}
const update = (id: string, change: (l: Lead) => Lead) => put({ leads: state.leads?.map((l) => (l.id === id ? change(l) : l)) ?? state.leads });

export const run = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  get: () => state,
  setForm: (f: Partial<Form>) => put({ form: { ...state.form, ...f } }),
  fail: (message: string) => put({ error: message }),
  // Check one business again (its card's "Try again").
  retry: (lead: Lead) => void checkOne(lead, runId),
};

async function checkOne(lead: Lead, id: number) {
  update(lead.id, (l) => ({ ...l, status: "running", error: undefined, wait: undefined, startedAt: Date.now(), endedAt: undefined }));
  let finished = false;
  try {
    const res = await fetch("/api/agent/company", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ searchId, companyId: lead.id, skills, stream: true }),
    });
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error ?? `The server answered ${res.status}`);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done || id !== runId) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (msg.type === "step") update(lead.id, (l) => ({ ...l, steps: [...l.steps, msg], shot: msg.screenshot ?? l.shot }));
        else if (msg.type === "result") {
          finished = true;
          update(lead.id, (l) => ({ ...l, status: "done", result: msg, wait: undefined }));
        } else if (msg.type === "error") {
          finished = true;
          update(lead.id, (l) => ({ ...l, status: "error", error: msg.error, wait: undefined }));
        }
      }
    }
  } catch (e) {
    // A real answer from the server (like "Sign in first"): show it.
    if (!(e instanceof TypeError)) {
      finished = true;
      update(lead.id, (l) => ({ ...l, status: "error", error: e instanceof Error ? e.message : "Checking failed" }));
    }
    // A TypeError is the connection dropping ("Load failed" in Safari,
    // "Failed to fetch" in Chrome). The server keeps going, so wait below.
  }
  if (!finished && id === runId) await waitForSaved(lead, id);
  update(lead.id, (l) => (l.status === "running" ? { ...l, status: "done", wait: undefined, endedAt: Date.now() } : { ...l, endedAt: l.endedAt ?? Date.now() }));
}

// The connection dropped before the result came ("Load failed"). The server
// is still checking, so ask for the saved result every few seconds, for up
// to 4 minutes. This runs nothing again and costs no credits.
async function waitForSaved(lead: Lead, id: number) {
  update(lead.id, (l) => ({ ...l, wait: "The connection dropped, but the agent is still checking. Waiting for the result…" }));
  const until = Date.now() + 4 * 60_000;
  while (Date.now() < until && id === runId) {
    await new Promise((r) => setTimeout(r, 5000));
    try {
      const res = await fetch(`/api/agent/company?companyId=${encodeURIComponent(lead.id)}`, { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.stage) {
        update(lead.id, (l) => ({ ...l, status: "done", result: j, wait: undefined }));
        return;
      }
      if (!res.ok && res.status < 500) break;
    } catch {
      // still offline: try again in a moment
    }
  }
  if (id === runId) update(lead.id, (l) => ({ ...l, status: "error", wait: undefined, error: "Couldn't get the result. Check your connection, then press Try again (it picks up the saved work)." }));
}

// A real run: pick businesses, then check them two at a time.
export async function startRun(opts: { skills: string[]; sector: string; city: string; count: number }) {
  if (state.running) return;
  const id = ++runId;
  skills = opts.skills;
  const t0 = Date.now();
  put({ error: null, note: null, leads: null, running: true, example: false, finding: { steps: ["Starting the agent"], startedAt: t0 }, startedAt: t0, findSecs: undefined });
  try {
    const j = await findStreaming(opts, id);
    if (id !== runId) return;
    searchId = j.searchId ?? "";
    const found: Lead[] = (j.leads ?? []).map((l: { id: string; name: string; website: string | null }) => ({ ...l, status: "waiting", steps: [] }));
    put({ note: j.note ?? null, leads: found, finding: null, findSecs: (Date.now() - t0) / 1000 });
    let next = 0;
    const worker = async () => {
      while (next < found.length && id === runId) await checkOne(found[next++], id);
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, found.length) }, worker));
    if (id === runId && found.length) {
      const ready = (state.leads ?? []).filter((l) => l.result?.stage === "needs_approval").length;
      pipNotice({
        id: `done:find:${t0}`,
        title: `Done: ${found.length} ${found.length === 1 ? "business" : "businesses"} checked`,
        text: ready ? `${ready} ${ready === 1 ? "draft is" : "drafts are"} waiting for your OK in Clients. Nothing sends until you approve.` : "No drafts this time. See what was found in Clients.",
        href: "/pipeline",
        action: "Review them",
      });
    }
  } catch (err) {
    // TypeError = the connection dropped ("Load failed" in Safari). The
    // businesses found so far are saved, so trying again reuses them.
    put({
      error:
        err instanceof TypeError
          ? "The connection dropped while finding businesses. Press Find businesses again: the ones already found are kept, so it doesn't start from scratch."
          : err instanceof Error
            ? err.message
            : "Something went wrong",
    });
  }
  if (id === runId) put({ running: false, finding: null });
}

type Found = { searchId?: string; leads?: { id: string; name: string; website: string | null }[]; note?: string | null };

// Step 1 with live progress: the server sends a line per step (searching
// Google Maps, checking ratings...). If the connection drops (you switched
// apps, the network blinked), the server keeps going, so ask for its saved
// answer every few seconds instead of failing.
async function findStreaming(opts: { skills: string[]; sector: string; city: string; count: number }, id: number): Promise<Found> {
  const addStep = (text: string) => {
    const f = state.finding;
    if (f && f.steps[f.steps.length - 1] !== text) put({ finding: { ...f, steps: [...f.steps, text] } });
  };
  let sid = "";
  try {
    const res = await fetch("/api/agent/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skills: opts.skills, sector: opts.sector, city: opts.city, count: opts.count, stream: true }),
    });
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error ?? `The server answered ${res.status}`);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done || id !== runId) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (msg.type === "search") sid = msg.searchId;
        else if (msg.type === "step") addStep(msg.text);
        else if (msg.type === "result") return msg as Found;
        else if (msg.type === "error") throw new Error(msg.error);
      }
    }
  } catch (e) {
    if (!(e instanceof TypeError) || !sid) throw e;
  }
  if (!sid) throw new Error("The search stopped before it started. Press Find businesses again.");
  // The line dropped: wait for the saved answer (up to 4 minutes, no credits).
  addStep("The connection dropped, but the agent is still finding businesses…");
  const until = Date.now() + 4 * 60_000;
  while (Date.now() < until && id === runId) {
    await new Promise((r) => setTimeout(r, 4000));
    try {
      const res = await fetch(`/api/agent/search?searchId=${encodeURIComponent(sid)}`, { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (res.ok && !j.pending) return j as Found;
      if (!res.ok && res.status < 500) throw new Error(j.error ?? "Finding businesses failed.");
    } catch (e) {
      if (!(e instanceof TypeError)) throw e;
    }
  }
  throw new TypeError("gave up waiting");
}

// The example run for visitors: same cards and counters, timed like a real one.
export async function startExample(example: { id: string; name: string; website: string; steps: Step[]; result: Result }[]) {
  if (state.running) return;
  const id = ++runId;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  // The same live "finding" steps a real run shows, a few seconds long.
  const t0 = Date.now();
  put({ error: null, running: true, example: true, leads: null, note: null, finding: { steps: ["Starting the agent"], startedAt: t0 }, startedAt: t0, findSecs: undefined });
  for (const text of [`Searching Google Maps for ${state.form.sector === "All types" ? "local" : state.form.sector.toLowerCase()} businesses in ${state.form.city.split(",")[0]} (Olostep)`, "Keeping only real local businesses (AI check)", "Checking ratings, reviews and phone numbers on Google Maps", "Picking your businesses"]) {
    await sleep(900);
    if (id !== runId) return;
    put({ finding: { ...state.finding!, steps: [...state.finding!.steps, text] } });
  }
  await sleep(700);
  if (id !== runId) return;
  put({ finding: null, findSecs: (Date.now() - t0) / 1000, note: "Example run with made-up businesses. Sign in to run it on real ones.", leads: example.map((x) => ({ id: x.id, name: x.name, website: x.website, status: "waiting", steps: [] })) });
  await Promise.all(
    example.map(async (x, n) => {
      await sleep(400 + n * 900);
      if (id !== runId) return;
      update(x.id, (l) => ({ ...l, status: "running", startedAt: Date.now() }));
      for (const st of x.steps) {
        await sleep(750);
        if (id !== runId) return;
        update(x.id, (l) => ({ ...l, steps: [...l.steps, st] }));
      }
      await sleep(600);
      if (id !== runId) return;
      update(x.id, (l) => ({ ...l, status: "done", result: x.result, endedAt: Date.now() }));
    }),
  );
  if (id === runId) put({ running: false });
}
