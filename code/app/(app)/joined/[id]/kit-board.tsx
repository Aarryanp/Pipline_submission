"use client";

import { AddToCalendar } from "@/components/add-to-calendar";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, ChevronDown, FileText, Link2, LoaderCircle, Plus, RefreshCw, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { ME, applyKitChange, memberName, progress, type Kit, type KitChange, type Requirement, type ReqKind } from "@/lib/brief2proof";
import type { Joined } from "@/lib/joined";
import { KIND_LABEL } from "@/lib/opportunity-format";
import { leaveEvent, newTeamLink, readBrief, runCheck, updateKit } from "@/app/(app)/joined/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { OrgLogo } from "@/components/opportunity/org-logo";
import { KIND_WORD, ProofRing, VerdictBadge, dayText, nextDate } from "@/components/joined/bits";
import { cn } from "@/lib/utils";
import { runJob, useJob } from "@/lib/bg-jobs";

// One joined event, laid out like Browse: the requirements on the left as
// cards (filter tabs on top, a note under them), and a soft panel on the
// right with where the team stands, the dates, the team, and the check.

const FILTERS: { value: "all" | ReqKind; label: string; note: string }[] = [
  { value: "all", label: "All", note: "Everything the brief asks for." },
  { value: "deliverable", label: "To hand in", note: "What your entry must include when you submit." },
  { value: "rule", label: "Rules", note: "Limits your entry must stay inside." },
  { value: "judging", label: "Judging", note: "What judges score." },
];

export function KitBoard({ item, sample, you }: { item: Joined; sample: boolean; you: string }) {
  const router = useRouter();
  const [kit, setKit] = useState<Kit>(item.kit);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("all");
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const o = item.data;

  // Every change shows at once, then saves; if saving fails it goes back.
  function change(c: KitChange) {
    const r = applyKitChange(kit, c);
    if (!r.ok) return setError(r.message);
    setError("");
    const before = kit;
    setKit(r.kit);
    if (sample) return;
    start(async () => {
      const saved = await updateKit(item.id, [c]);
      if (!saved.ok) {
        setKit(before);
        setError(saved.message ?? "Couldn't save that.");
      }
    });
  }

  const p = progress(kit);
  const next = nextDate(kit.dates, o.deadline);
  const list = kit.requirements.filter((r) => filter === "all" || r.kind === filter);
  const results = new Map((kit.check?.results ?? []).map((c) => [c.reqId, c]));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start gap-4">
        <OrgLogo src={o.logo} name={o.org} className="size-14" />
        {/* Phones: the title takes the full row, the button goes below it. */}
        <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-4.5rem)]">
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">{KIND_LABEL[o.kind]}</span>
          <h1 className="mt-1.5 text-[26px] font-bold leading-tight tracking-tight lg:text-[30px]">{o.title}</h1>
          <p className="text-sm text-muted-foreground">{o.org}</p>
          {kit.summary && <p className="mt-2 max-w-2xl text-[15px]">{kit.summary}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={o.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Open on Unstop <ArrowUpRight />
          </a>
        </div>
        <AddToCalendar
          className="w-full"
          name={o.title}
          events={[
            ...kit.dates.map((d) => ({ uid: `${item.id}-${d.date}-${d.label}`, title: `${o.title}: ${d.label}`, date: d.date, url: o.url })),
            ...(o.deadline && !kit.dates.length ? [{ uid: `${item.id}-deadline`, title: `${o.title}: deadline`, date: o.deadline, url: o.url }] : []),
          ]}
        />
      </header>

      {!kit.readAt && !sample ? (
        <Reading id={item.id} onDone={() => router.refresh()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(320px,5fr)]">
          <section id="requirements" className="min-w-0 scroll-mt-24">
            <div role="tablist" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
              {FILTERS.map((f) => {
                const on = f.value === filter;
                const n = kit.requirements.filter((r) => f.value === "all" || r.kind === f.value).length;
                return (
                  <button
                    key={f.value}
                    role="tab"
                    type="button"
                    aria-selected={on}
                    onClick={() => setFilter(f.value)}
                    className={cn(
                      "press flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold transition-colors hover:border-foreground/30",
                      on && "border-primary bg-primary text-primary-foreground hover:border-primary",
                    )}
                  >
                    {f.label}
                    <span className={cn("text-xs tabular-nums", on ? "text-primary-foreground/75" : "text-muted-foreground")}>{n}</span>
                  </button>
                );
              })}
            </div>
            <p className="mb-4 text-sm text-muted-foreground">{FILTERS.find((f) => f.value === filter)!.note}</p>

            {list.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-border p-8 text-center">
                <p className="font-bold">Nothing here yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Add the rules page or brief PDF below, or add a requirement yourself.</p>
              </div>
            ) : (
              <ol key={filter} className="flex flex-col gap-3">
                {list.map((r, i) => (
                  <ReqCard key={r.id} r={r} kit={kit} you={you} index={i} result={results.get(r.id) ?? null} onChange={change} />
                ))}
              </ol>
            )}
            {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
            <AddRequirement onAdd={(text, reqKind) => change({ kind: "add_requirement", text, reqKind })} kind={filter === "all" ? "deliverable" : filter} />
            <BriefSources id={item.id} kit={kit} sample={sample} onDone={() => router.refresh()} />
          </section>

          <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:rounded-card lg:border lg:border-border lg:bg-card lg:p-6">
            <Standing kit={kit} p={p} next={next} />
            <Team kit={kit} you={you} sample={sample} id={item.id} onChange={change} />
            <CheckEntry id={item.id} kit={kit} sample={sample} onDone={() => router.refresh()} />
            {!sample && <Leave id={item.id} />}
          </aside>
        </div>
      )}
    </div>
  );
}

// ---------- Reading the brief the first time ----------

// Runs outside this screen (lib/bg-jobs.ts): leave the page and it still
// finishes, Pip says when, and the list is here when you come back.
function Reading({ id, onDone }: { id: string; onDone: () => void }) {
  const key = `brief:${id}`;
  const job = useJob<{ ok: boolean; message?: string }>(key);
  const message = job.error ?? (job.result && !job.result.ok ? (job.result.message ?? "Couldn't read the brief.") : "");
  const [stage, setStage] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void runJob(
      key,
      {
        label: "Reading the brief…",
        href: `/joined/${id}`,
        done: (r) => (r.ok ? { title: "The brief is read", text: r.message ?? "Your requirements list is ready. Check it against the rules page.", action: "Open it" } : { title: "I couldn't read the brief", text: r.message ?? "Add the rules page or a PDF and I'll try again.", action: "Open it" }),
      },
      () => readBrief(id),
    );
  }, [id, key]);
  useEffect(() => {
    const t = setTimeout(() => setStage(1), 6000);
    return () => clearTimeout(t);
  }, []);
  const finished = !job.running && Boolean(job.result || job.error);
  useEffect(() => {
    if (finished) onDone();
  }, [finished, onDone]);
  const steps = ["Olostep is reading the full listing on Unstop", "Gemini is pulling out what your entry must include", "Checking every requirement against the brief's own words"];
  return (
    <div className="rounded-card border border-border bg-card p-6">
      <h2 className="text-lg font-bold">Reading the brief</h2>
      <p className="mb-4 text-sm text-muted-foreground">This takes about a minute the first time.</p>
      <ol className="route">
        {steps.map((s, i) => (
          <li key={s} className={cn("stop text-sm font-semibold", i < stage + 1 ? "is-live" : "opacity-50")}>
            <span className="dot" />
            {s}
          </li>
        ))}
      </ol>
      {message && <p className="mt-4 text-sm text-destructive">{message}</p>}
    </div>
  );
}

// ---------- One requirement ----------

function ReqCard({ r, kit, you, index, result, onChange }: { r: Requirement; kit: Kit; you: string; index: number; result: NonNullable<Kit["check"]>["results"][number] | null; onChange: (c: KitChange) => void }) {
  const [open, setOpen] = useState(false);
  const owner = memberName(kit, r.owner, you);
  return (
    <li
      style={{ "--i": Math.min(index, 10) } as React.CSSProperties}
      className={cn("settle rounded-card border border-border bg-card p-4 transition-shadow", open && "ring-2 ring-primary")}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={r.done}
          aria-label={r.done ? "Mark as not done" : "Mark as done"}
          onClick={() => onChange({ kind: "set_done", id: r.id, done: !r.done })}
          className={cn("press hit mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors", r.done ? "border-ok bg-ok text-white" : "border-input hover:border-foreground/40")}
        >
          {r.done && <Check className="size-4" strokeWidth={3} />}
        </button>
        <button type="button" onClick={() => setOpen(!open)} className="min-w-0 flex-1 text-left">
          <span className={cn("block text-[15px] font-semibold leading-snug", r.done && "text-muted-foreground line-through decoration-1")}>{r.text}</span>
          <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <span className="rounded-full border border-border px-2 py-0.5">{KIND_WORD[r.kind]}</span>
            {owner && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-foreground">{owner}</span>}
            {result && <VerdictBadge verdict={result.verdict} />}
            {r.added === "team" && <span>Added by your team</span>}
          </span>
        </button>
        <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </div>

      {open && (
        <div className="pp-rise mt-4 flex flex-col gap-3 border-t border-border pt-4 text-sm" style={{ animationDuration: "0.3s" }}>
          {r.quote && (
            <p className="text-muted-foreground">
              <span className="font-semibold text-foreground">The brief says: </span>“{r.quote}”
            </p>
          )}
          {result && (
            <div className="rounded-xl bg-muted px-3 py-2.5">
              <p className="font-semibold">{result.note}</p>
              {result.quote && (
                <p className="mt-1 text-muted-foreground">
                  “{result.quote}”{result.source && <span className="text-xs"> · {result.source}</span>}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Who&apos;s on it</span>
            {[{ id: ME, name: you }, ...kit.members].map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={r.owner === m.id}
                onClick={() => onChange({ kind: "assign", id: r.id, memberId: r.owner === m.id ? null : m.id })}
                className={cn("press rounded-full border px-3 py-1 text-xs font-semibold transition-colors", r.owner === m.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-foreground/30")}
              >
                {m.name}
              </button>
            ))}
            <button type="button" onClick={() => onChange({ kind: "remove_requirement", id: r.id })} className="press ml-auto inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-destructive">
              <Trash2 className="size-3.5" /> Remove
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function AddRequirement({ onAdd, kind }: { onAdd: (text: string, kind: ReqKind) => void; kind: ReqKind }) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onAdd(text, kind);
        setText("");
      }}
      className="mt-3 flex gap-2"
    >
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Add a requirement, like “Slides as a PDF”" aria-label="New requirement" enterKeyHint="done" className="h-11 min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-[15px] shadow-sm outline-none placeholder:text-muted-foreground focus:border-foreground/40" />
      <Button type="submit" variant="outline" disabled={!text.trim()}>
        <Plus /> Add
      </Button>
    </form>
  );
}

// Where the requirements came from, and adding a rules page or PDF.
function BriefSources({ id, kit, sample, onDone }: { id: string; kit: Kit; sample: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const key = `brief-more:${id}`;
  const job = useJob<{ ok: boolean; message?: string }>(key);
  const pending = job.running;
  const message = job.error ?? (job.result ? (job.result.message ?? (job.result.ok ? "Done. The list is up to date." : "Couldn't read that.")) : "");
  const send = (form: FormData | undefined) =>
    void runJob(key, { label: "Reading the brief…", href: `/joined/${id}`, done: (r) => (r.ok ? { title: "The brief is read again", text: "Your requirements list is up to date.", action: "Open it" } : null) }, () => readBrief(id, form)).then((r) => {
      if (r?.ok) {
        setOpen(false);
        onDone();
      }
    });
  return (
    <div className="mt-6 rounded-2xl border border-border p-4 text-sm">
      <p className="text-muted-foreground">
        <span className="font-semibold text-foreground">Read from: </span>
        {kit.sources.map((s, i) => (
          <span key={i}>
            {i > 0 && ", "}
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
                {s.label}
              </a>
            ) : (
              s.label
            )}
          </span>
        ))}
        . Every requirement is backed by the brief&apos;s own words.
      </p>
      {!open ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} disabled={sample}>
            <Plus /> Add the rules page or PDF
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => send(undefined)} disabled={sample || pending}>
            {pending ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} Read again
          </Button>
        </div>
      ) : (
        <form action={(f) => send(f)} className="mt-3 flex flex-col gap-2">
          <input name="link" inputMode="url" autoCapitalize="off" enterKeyHint="go" placeholder="Link to the rules or brief page" className="h-11 rounded-full border border-border bg-card px-4 outline-none placeholder:text-muted-foreground focus:border-foreground/40" />
          <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-dashed border-border px-4 text-muted-foreground hover:border-foreground/40">
            <FileText className="size-4" />
            <input name="pdf" type="file" accept="application/pdf" className="min-w-0 flex-1 text-sm file:mr-2 file:rounded-full file:border-0 file:bg-muted file:px-3 file:py-1 file:text-sm file:font-semibold" />
          </label>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {pending && <LoaderCircle className="animate-spin" />} {pending ? "Reading…" : "Read it"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {message && <p className="mt-2 text-sm text-muted-foreground">{message}</p>}
    </div>
  );
}

// ---------- The panel on the right ----------

function Standing({ kit, p, next }: { kit: Kit; p: ReturnType<typeof progress>; next: ReturnType<typeof nextDate> }) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return (
    <section id="standing" className="scroll-mt-24">
      <h2 className="mb-3 text-sm font-bold">Where you stand</h2>
      <div className="flex items-center gap-4">
        <ProofRing done={p.done} total={p.total} size={72} />
        <div className="text-sm">
          <p className="font-bold">
            {p.done} of {p.total} done
          </p>
          {p.checked ? (
            <p className="text-muted-foreground">
              Last check: {p.shown} shown, {p.missing + p.conflicts} to fix{p.unsure ? `, ${p.unsure} not sure` : ""}
            </p>
          ) : (
            <p className="text-muted-foreground">Check your entry below to see what&apos;s missing.</p>
          )}
        </div>
      </div>
      {kit.dates.length > 0 && (
        <ol className="mt-4 flex flex-col gap-1.5">
          {kit.dates.map((d) => (
            <li key={d.label + d.date} className={cn("flex justify-between gap-3 rounded-xl bg-muted px-3 py-2 text-sm", d.date < today && "opacity-50")}>
              <span className="font-semibold">{d.label}</span>
              <span className={cn("shrink-0 tabular-nums", next?.date === d.date && "font-bold")}>{dayText(d.date)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Team({ kit, you, sample, id, onChange }: { kit: Kit; you: string; sample: boolean; id: string; onChange: (c: KitChange) => void }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [copied, setCopied] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();
  const people = [{ id: ME, name: you, role: "" }, ...kit.members];
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/team/${kit.token}`;
  return (
    <section id="team" className="scroll-mt-24">
      <h2 className="mb-3 text-sm font-bold">Team</h2>
      <ul className="flex flex-col gap-1.5">
        {people.map((m) => {
          const mine = kit.requirements.filter((r) => r.owner === m.id);
          return (
            <li key={m.id} className="flex items-center gap-3 rounded-xl px-1 py-1">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{m.name.charAt(0).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{m.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[m.role, mine.length ? `${mine.filter((r) => r.done).length} of ${mine.length} done` : "Nothing given yet"].filter(Boolean).join(" · ")}
                </span>
              </span>
              {m.id !== ME && (
                <button type="button" aria-label={`Remove ${m.name}`} onClick={() => onChange({ kind: "remove_member", id: m.id })} className="press hit rounded-full p-1.5 text-muted-foreground hover:text-destructive">
                  <X className="size-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onChange({ kind: "add_member", name, role });
            setName("");
            setRole("");
            setAdding(false);
          }}
          className="mt-2 flex flex-col gap-2"
        >
          <div className="flex gap-2">
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Name" aria-label="Name" autoComplete="off" autoCapitalize="words" enterKeyHint="next" className="h-10 min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-sm outline-none focus:border-foreground/40" />
            <input value={role} onChange={(e) => setRole(e.target.value)} maxLength={40} placeholder="Role, like Design" aria-label="Role" enterKeyHint="done" className="h-10 min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-sm outline-none focus:border-foreground/40" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={!name.trim()}>
              Add
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
            <UserPlus /> Add a teammate
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(link).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
          >
            {copied ? <Check /> : <Link2 />} {copied ? "Copied" : "Copy team link"}
          </Button>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Teammates open the team link to see this dashboard, without signing in.{" "}
        {!sample && (
          <button type="button" onClick={() => start(async () => { await newTeamLink(id); router.refresh(); })} className="font-semibold underline underline-offset-2 hover:text-foreground">
            New link
          </button>
        )}
      </p>
    </section>
  );
}

function CheckEntry({ id, kit, sample, onDone }: { id: string; kit: Kit; sample: boolean; onDone: () => void }) {
  const key = `check:${id}`;
  const job = useJob<{ ok: boolean; message?: string }>(key);
  const pending = job.running;
  const message = job.error ?? (job.result ? (job.result.message ?? (job.result.ok ? "Checked. Open a requirement to see why." : "Couldn't check it.")) : "");
  return (
    <section id="check" className="scroll-mt-24">
      <h2 className="mb-1 flex items-center gap-1.5 text-sm font-bold">
        <ShieldCheck className="size-4" /> Check your entry
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">Paste your project&apos;s links or add your report or deck. Each requirement gets a verdict with the exact words that prove it.</p>
      <form
        action={(f) =>
          void runJob(key, { label: "Checking your entry…", href: `/joined/${id}`, done: (r) => (r.ok ? { title: "Your entry is checked", text: "Each requirement gets a verdict.", action: "See the check" } : null) }, () => runCheck(id, f)).then((r) => {
            if (r?.ok) onDone();
          })
        }
        className="flex flex-col gap-2"
      >
        {["GitHub repository link", "Live app link", "Another link (devpost, docs…)"].map((p, i) => (
          <input key={p} name="link" inputMode="url" autoCapitalize="off" placeholder={p} defaultValue={i === 0 && sample ? kit.check?.sources[0]?.url ?? "" : undefined} className="h-10 rounded-full border border-border bg-card px-4 text-sm outline-none placeholder:text-muted-foreground focus:border-foreground/40" />
        ))}
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-dashed border-border px-4 text-sm text-muted-foreground hover:border-foreground/40">
          <FileText className="size-4" />
          <input name="pdf" type="file" accept="application/pdf" className="min-w-0 flex-1 text-sm file:mr-2 file:rounded-full file:border-0 file:bg-muted file:px-3 file:py-0.5 file:text-xs file:font-semibold" />
        </label>
        <Button type="submit" disabled={pending || sample || !kit.requirements.length}>
          {pending ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />} {pending ? "Checking… about a minute" : "Check against the brief"}
        </Button>
      </form>
      {kit.check && (
        <p className="mt-2 text-xs text-muted-foreground">
          Last checked {new Date(kit.check.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} against {kit.check.sources.map((s) => s.label).join(", ")}.
        </p>
      )}
      {message && <p className="mt-2 text-sm">{message}</p>}
      {sample && <p className="mt-2 text-xs text-muted-foreground">Example: this check was run on a made-up README.</p>}
    </section>
  );
}

function Leave({ id }: { id: string }) {
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="border-t border-border pt-4 text-xs text-muted-foreground">
      {sure ? (
        <span className="flex items-center gap-2">
          Remove this checklist and team? The listing stays in My applications.
          <button type="button" disabled={pending} onClick={() => start(async () => { const r = await leaveEvent(id); if (r.ok) router.push("/joined"); })} className="font-semibold text-destructive">
            Remove
          </button>
          <button type="button" onClick={() => setSure(false)} className="font-semibold">
            Keep
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setSure(true)} className="font-semibold hover:text-foreground">
          Leave this event
        </button>
      )}
    </div>
  );
}
