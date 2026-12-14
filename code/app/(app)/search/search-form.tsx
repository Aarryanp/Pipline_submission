"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, FileText, Loader2, Gauge, Globe, Link2, Mail, Map as MapIcon, Search, Sparkles, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { BusinessTypePicker } from "@/components/business-type-picker";
import { CityPicker } from "@/components/city-picker";
import { HowItWorks } from "@/components/how-it-works";
import { isKnownCity, searchCity } from "@/lib/cities";
import { isStartupKind } from "@/lib/startup-lists";
import { cn } from "@/lib/utils";
import { Marked } from "@/components/mark";
import { AT_ONCE, run, startExample, startRun, type Lead, type Result, type RunState, type Step } from "./run-store";
import { runProgress, steady, timeLeftText, type Stage } from "./progress";

// Screen 3: New search, and the agent at work.
// "Run the agent" picks businesses, then checks them three at a time. Each
// business streams what Olostep is doing (mapping the site, reading pages,
// finding contacts, pulling their services) and what Google measures, live.
// Not signed in? The same button plays an example run with made-up
// businesses, so visitors can see what the agent does.


const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  map: MapIcon,
  home: Globe,
  pages: FileText,
  contacts: Mail,
  links: Link2,
  content: Sparkles,
  speed: Gauge,
};


export function SearchForm({ signedIn, layout = "side", left }: { signedIn: boolean; layout?: "side" | "hero"; left?: number }) {
  const router = useRouter();
  // The run lives in run-store.ts, outside this screen, so it keeps going
  // when you open other pages, and this screen shows it again when you come back.
  const runState = useSyncExternalStore(run.subscribe, run.get, run.get);
  const { form, leads, note, error, running, finding } = runState;
  const { offers, sector, city, count } = form;
  const setOffers = (f: (all: string[]) => string[]) => run.setForm({ offers: f(offers) });
  const setSector = (v: string) => run.setForm({ sector: v });
  const setCity = (v: string) => run.setForm({ city: v });
  const setCount = (v: number) => run.setForm({ count: v });
  const results = useRef<HTMLDivElement>(null);
  // Searches left today (lib/find-limit.ts), shown before you press the
  // button instead of as an error after. Counts a run started here too.
  const [usedHere, setUsedHere] = useState(0);
  const leftNow = left === undefined ? undefined : Math.max(0, left - usedHere);
  const outOfRuns = signedIn && leftNow === 0;
  // When a run starts, bring its cards into view (on a phone they're below the form).
  const started = Boolean(leads);
  useEffect(() => {
    const el = results.current;
    if (started && el && el.getBoundingClientRect().top > window.innerHeight - 160) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [started]);

  function start(e: React.FormEvent) {
    e.preventDefault();
    if (!sector.trim()) return run.fail("Pick a type of business.");
    // Startups come from all of India (7 Dec), so they need no city.
    const startups = isStartupKind(sector);
    if (!startups && !isKnownCity(city)) return run.fail("Pick a city from the list.");
    if (!signedIn) return void startExample(EXAMPLE);
    if (outOfRuns) return;
    setUsedHere((n) => n + 1);
    void startRun({ skills: packsOf(offers), sector, city: startups ? "India" : searchCity(city), count });
  }

  const all = leads ?? [];
  const sum = (step: string) => all.reduce((n, l) => n + (l.steps.find((s) => s.step === step)?.value ?? 0), 0);
  const stats = [
    { label: "Pages mapped", value: sum("map") },
    { label: "Emails found", value: sum("contacts") },
    { label: "Real problems", value: all.filter((l) => l.result && l.result.stage !== "skipped").length },
    { label: "Ready to approve", value: all.filter((l) => l.result?.stage === "needs_approval").length, highlight: true },
  ];
  const doneCount = all.filter((l) => l.status === "done" || l.status === "error").length;


  const runView = !leads && finding ? (
    <>
      <RunProgress state={runState} />
      <FindingView finding={finding} />
    </>
  ) : leads && (
    <>
      {running && <RunProgress state={runState} />}
      <div ref={results} className="grid scroll-mt-24 grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((st, i) => (
          <div key={st.label} style={{ "--i": i } as React.CSSProperties} className="settle rounded-card border border-border bg-card px-4 py-3.5">
            <CountUp value={st.value} className={cn("text-[28px] font-bold tabular-nums leading-none tracking-[-0.02em]", st.highlight && st.value > 0 && "text-ok-ink")} />
            <p className="mt-2 text-[13px] text-muted-foreground">{st.label}</p>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>{note}</span>
        <span className="shrink-0 tabular-nums">
          {doneCount}/{leads.length} checked
        </span>
      </div>
      {leads.length === 0 && <p className="text-sm text-muted-foreground">No businesses to check for this search yet.</p>}
      <div className="flex flex-col gap-3">
        {leads.map((l, i) => (
          <LeadCard key={l.id} lead={l} index={i} onRetry={signedIn && l.status === "error" ? () => run.retry(l) : undefined} />
        ))}
      </div>
      {!running && signedIn && layout === "hero" && leads.length > 0 && (
        // On the empty Clients page: reload it, and the businesses show in the inbox.
        <button type="button" onClick={() => router.refresh()} className="press settle self-start rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
          See your clients
        </button>
      )}
      {!running && layout === "side" && leads.some((l) => l.result?.stage === "needs_approval") && (
        <Link href={signedIn ? "/pipeline" : "/pitch/sample-1"} transitionTypes={["tab"]} className="press settle self-start rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
          {signedIn ? "Review the drafts" : "See an example draft"}
        </Link>
      )}
    </>
  );

  const offerField = (
    <fieldset className="flex flex-col">
      <legend className="mb-2 text-sm font-semibold">
        What you offer <span className="font-normal text-muted-foreground">· pick one or more</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {OFFERS.map((o) => {
          const on = offers.includes(o.key);
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              title={o.hint}
              onClick={() => setOffers((all) => (on ? (all.length > 1 ? all.filter((k) => k !== o.key) : all) : [...all, o.key]))}
              className={cn(
                "press rounded-full border border-border px-3.5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
                on && "border-foreground bg-foreground text-background hover:text-background",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-muted-foreground">{OFFERS.filter((o) => offers.includes(o.key)).map((o) => o.hint).join(" ")}</p>
    </fieldset>
  );
  const sectorField = (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="sector">Type of business</Label>
      <BusinessTypePicker id="sector" value={sector} onChange={setSector} />
    </div>
  );
  const cityField = isStartupKind(sector) ? (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">Where</span>
      <p className="flex h-12 items-center rounded-xl border border-dashed border-input px-3.5 text-[15px] text-muted-foreground">All of India</p>
    </div>
  ) : (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="city">City</Label>
      <CityPicker id="city" value={city} onChange={setCity} />
    </div>
  );
  const countField = (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold" id="count-label">
        How many businesses to check
      </span>
      <div role="radiogroup" aria-labelledby="count-label" className="flex w-fit rounded-full border border-border bg-muted p-1">
        {[3, 6, 10, 15, 20].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={count === n}
            onClick={() => setCount(n)}
            className={cn("press h-8 min-w-11 rounded-full px-3 text-sm font-semibold tabular-nums text-muted-foreground transition-colors hover:text-foreground", count === n && "bg-background text-foreground shadow-sm")}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
  const submit = (
    <Button type="submit" disabled={running || outOfRuns} className="h-12 px-6">
      <Search /> {running ? "Agent at work…" : !signedIn ? "Watch an example run" : outOfRuns ? "Next search tomorrow" : "Find businesses"}
    </Button>
  );
  const footnote = !signedIn
    ? "You're not signed in, so this plays an example run with made-up businesses."
    : leftNow === undefined || running
      ? ""
      : outOfRuns
        ? "You've used all of today's searches. The businesses they found stay in Clients."
        : `${leftNow} ${leftNow === 1 ? "search" : "searches"} left today.`;

  // Clients with no businesses yet: one centred card, form first, then the
  // five steps the agent takes as a scroll story under it (HowItWorks).
  if (layout === "hero") {
    return (
      <>
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6">
        <form onSubmit={start} className="settle relative z-20 flex flex-col gap-5 rounded-card border border-border bg-card p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {sectorField}
            {cityField}
          </div>
          {offerField}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            {countField}
            {submit}
          </div>
          {footnote && <p className="-mt-1 text-xs text-muted-foreground">{footnote}</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </form>
        {runView}
      </div>
      {!leads && !finding && <HowItWorks startId="sector" />}
      </>
    );
  }

  return (
    // Laptop: the form on the left, stacked top to bottom, and the agent's
    // work on the right. Phone: the form, then the work below it.
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
      <form onSubmit={start} className="settle relative z-20 flex flex-col gap-5 rounded-card border border-border bg-card p-5 lg:sticky lg:top-24">
        {sectorField}
        {cityField}
        {offerField}
        {countField}
        {submit}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {footnote && <p className="text-xs text-muted-foreground">{footnote}</p>}
      </form>

      <div className="flex min-w-0 flex-col gap-4">
        {/* Before a run: what the agent does, as a picture with an example. */}
        {!leads && !finding && <StepsColumn />}
        {runView}
      </div>
    </div>
  );
}

// What a student can offer. Each one uses one of the agent's skill packs
// (lib/skill-packs): the pack decides which problems count as proof and
// what the email offers. Two offers can share a pack.
const OFFERS = [
  { key: "websites", label: "Websites", pack: "web", hint: "Websites: speed on a phone, HTTPS and contact links." },
  { key: "speed", label: "Faster sites", pack: "web", hint: "Faster sites: Google times the site on a phone." },
  { key: "mobile", label: "Mobile-friendly sites", pack: "design", hint: "Mobile-friendly: Google's phone-screen check." },
  { key: "redesign", label: "Redesigns", pack: "design", hint: "Redesigns: pages that break on phones or load heavy images." },
  { key: "seo", label: "SEO", pack: "seo", hint: "SEO: Google's SEO score, page title and description." },
  { key: "contact", label: "WhatsApp and contact buttons", pack: "web", hint: "Contact: no phone link, WhatsApp or booking form." },
  { key: "chatbot", label: "Chatbots", pack: "chatbot", hint: "Chatbots: no chat or WhatsApp to ask a question." },
  { key: "booking", label: "Online booking", pack: "chatbot", hint: "Booking: no way to book or enquire online." },
];

const packsOf = (keys: string[]) => [...new Set(OFFERS.filter((o) => keys.includes(o.key)).map((o) => o.pack))];

// The agent's five steps, each with a tiny made-up example.
const STEPS = [
  { icon: MapIcon, title: "Find", text: "Olostep searches your city", example: "Sunrise Dental, Nagpur" },
  { icon: Gauge, title: "Measure", text: "Google tests each site on a phone", example: "9.1 s to open", proof: true },
  { icon: Wrench, title: "Fix", text: "A small fix, on their own page", example: "Opens in 2.3 s", proof: true },
  { icon: Mail, title: "Draft", text: "Gemini writes it in your words", example: "“Hi Dr Rao, your site…”" },
  { icon: Check, title: "You approve", text: "You read it and send it", example: "Approve and send", last: true },
];

// Find businesses: the same steps down a line, each with its example,
// so it reads like the agent's work on one business.
function StepsColumn() {
  return (
    <section className="settle rounded-card border border-border bg-card p-5" style={{ "--i": 1 } as React.CSSProperties}>
      <h2 className="text-[17px] font-bold tracking-tight">What the agent does</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">For each business, in about a minute:</p>
      <ol className="mt-5 flex flex-col">
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative flex gap-4 pb-5 last:pb-0">
            {i < STEPS.length - 1 && <span aria-hidden className="absolute top-11 bottom-1 left-[19px] w-0.5 rounded bg-border" />}
            <span className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted", s.last && "bg-primary text-primary-foreground")}>
              <s.icon className="size-[18px]" />
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-0.5">
              <span className="min-w-0">
                <span className="block text-[15px] font-bold">{s.title}</span>
                <span className="block text-[13px] text-muted-foreground">{s.text}</span>
              </span>
              <span className="rounded-lg bg-muted px-2.5 py-1 text-[13px] font-semibold">{s.proof ? <Marked text={s.example} /> : s.example}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LeadCard({ lead, index, onRetry }: { lead: Lead; index: number; onRetry?: () => void }) {
  const domain = lead.website?.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  const verdict = lead.result
    ? lead.result.stage === "needs_approval"
      ? { text: "Draft ready", cls: "bg-ok text-primary-foreground" }
      : lead.result.stage === "audited"
        ? { text: "Real problem", cls: "bg-destructive-soft text-destructive" }
        : { text: "Skipped", cls: "bg-muted text-muted-foreground" }
    : lead.status === "error"
      ? { text: "Error", cls: "bg-destructive-soft text-destructive" }
      : null;
  return (
    <div style={{ "--i": index } as React.CSSProperties} className={cn("settle flex gap-4 rounded-2xl bg-card p-4 shadow-card transition-opacity", lead.status === "waiting" && "opacity-60")}>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold">{lead.name}</p>
            <p className="truncate text-xs text-muted-foreground">{domain ?? "No website"}</p>
          </div>
          {verdict ? (
            <span className={cn("pp-pop shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", verdict.cls)}>{verdict.text}</span>
          ) : (
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{lead.status === "running" ? "Checking" : "Waiting"}</span>
          )}
        </div>
        {/* The agent's checks, drawn as stops on a route line:
            green when a check went fine, red when it found a problem. */}
        <ol className="route mt-3">
          {lead.steps.map((s, i) => {
            const Icon = ICONS[s.step] ?? Check;
            return (
              <li key={i} className={cn("stop text-[13px]", s.ok ? "is-ok" : "is-bad")}>
                <span className="dot" />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-semibold">
                    {s.ok ? <Icon className="size-3.5 shrink-0 text-ok-ink" /> : <AlertTriangle className="size-3.5 shrink-0 text-destructive" />}
                    <span><Marked text={s.label} /></span>
                  </span>
                  {s.detail && <span className="block truncate text-xs text-muted-foreground">{s.detail}</span>}
                </span>
              </li>
            );
          })}
          {lead.status === "running" && (
            <li className="stop is-live text-[13px] text-muted-foreground">
              <span className="dot" />
              {lead.wait ?? (lead.steps.length ? "Working…" : "Olostep is opening the site…")}
            </li>
          )}
        </ol>
        {lead.result && (
          <p className="pp-rise mt-3 rounded-xl bg-muted px-3 py-2 text-[13px]">
            {lead.result.topProblem && <span className="block font-semibold">{lead.result.topProblem}</span>}
            <span className="text-muted-foreground">{lead.result.note}</span>
          </p>
        )}
        {lead.error && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 text-[13px] text-destructive">{lead.error}</p>
            {onRetry && (
              <button type="button" onClick={onRetry} className="press shrink-0 rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold hover:border-foreground/30">
                Try again
              </button>
            )}
          </div>
        )}
      </div>
      {lead.shot && (
        // Google's test-phone view of their home page.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={lead.shot} alt={`${lead.name} on a phone`} className="pp-pop hidden h-44 w-auto shrink-0 self-start rounded-2xl border-4 border-ink object-cover object-top sm:block" />
      )}
    </div>
  );
}

// A number that counts up smoothly when it changes.
function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 700);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(a + (value - a) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <p className={className}>{shown.toLocaleString("en-IN")}</p>;
}

// Made-up businesses for the example run (same ones as the example Clients list).
const EXAMPLE: { id: string; name: string; website: string; steps: Step[]; result: Result }[] = [
  {
    id: "ex-1",
    name: "Sunrise Dental Care",
    website: "sunrisedental.example",
    steps: [
      { step: "map", label: "Mapped 42 pages", detail: "Olostep found every page on the site", ok: true, value: 42 },
      { step: "pages", label: "Read 3 more pages", detail: "contact, about, services", ok: true },
      { step: "contacts", label: "Found an email and 2 social links", detail: "hello@sunrisedental.example", ok: true, value: 1 },
      { step: "speed", label: "Takes 9.1 s to open on a phone", detail: "Google PageSpeed score 28 out of 100", ok: false },
    ],
    result: { stage: "needs_approval", topProblem: "Takes 9.1 s to open on a phone", note: "A draft email is waiting for you to approve." },
  },
  {
    id: "ex-2",
    name: "Green Leaf Physiotherapy",
    website: "greenleafphysio.example",
    steps: [
      { step: "map", label: "Mapped 18 pages", detail: "Olostep found every page on the site", ok: true, value: 18 },
      { step: "home", label: "No padlock (HTTPS)", detail: "Browsers show \u201cNot secure\u201d", ok: false },
      { step: "contacts", label: "Found an email", detail: "from the contact page", ok: true, value: 1 },
      { step: "speed", label: "Opens in 3.2 s on a phone", detail: "Google PageSpeed score 71 out of 100", ok: true },
    ],
    result: { stage: "needs_approval", topProblem: "No HTTPS, browsers show \u201cNot secure\u201d", note: "A draft email is waiting for you to approve." },
  },
  {
    id: "ex-3",
    name: "Metro Heart Institute",
    website: "metroheart.example",
    steps: [
      { step: "map", label: "Mapped 120 pages", detail: "Olostep found every page on the site", ok: true, value: 120 },
      { step: "contacts", label: "Found an email and a booking form", detail: "from the contact page", ok: true, value: 1 },
      { step: "speed", label: "Opens in 1.9 s on a phone", detail: "Google PageSpeed score 92 out of 100", ok: true },
    ],
    result: { stage: "skipped", topProblem: null, note: "Fast and secure, nothing to prove, so no pitch." },
  },
];

// While the agent is finding businesses (before any card exists): what it's
// doing right now, live from the server, with a moving radar and a timer, so
// the screen never sits still. The run keeps going if you open other pages.
function FindingView({ finding }: { finding: { steps: string[]; startedAt: number } }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.max(0, Math.round((now - finding.startedAt) / 1000));
  const last = finding.steps.length - 1;
  return (
    <section aria-live="polite" className="settle rounded-card border border-border bg-card p-5 lg:p-6">
      <div className="flex items-center gap-4">
        <span className="relative flex size-12 shrink-0 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-primary/15" />
          <span className="absolute inset-1.5 animate-pulse rounded-full bg-primary/10" />
          <Search className="relative size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-bold leading-tight">Finding businesses for you</h2>
          <p className="text-sm text-muted-foreground">{secs < 60 ? `${secs} s so far` : `${Math.floor(secs / 60)} min ${secs % 60} s so far`}</p>
        </div>
      </div>
      <ol className="mt-5 flex flex-col gap-2.5">
        {finding.steps.map((s, i) => (
          <li key={`${i}-${s}`} className="pp-mask-rise flex items-start gap-2.5 text-sm" style={{ "--i": 0 } as React.CSSProperties}>
            {i < last ? (
              <Check className="mt-0.5 size-4 shrink-0 text-ok-ink" />
            ) : (
              <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground" />
            )}
            <span className={i < last ? "text-muted-foreground" : "font-semibold"}>{s}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-col gap-2.5" aria-hidden>
        {[0, 1, 2].map((n) => (
          <div key={n} className="flex items-center gap-3 rounded-lg border border-border p-3">
            <span className="skeleton size-9 shrink-0 rounded-full" />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="skeleton h-3 w-2/5 !rounded" />
              <span className="skeleton h-2.5 w-3/4 !rounded" />
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// The progress bar for a whole run (8 Dec): which of the three stages it's
// in, a bar that fills as businesses are found and checked, and about how
// long is left (app/(app)/search/progress.ts). Sits above the live steps and
// the business cards, and stays put while you scroll on a laptop.
const STAGES: { key: Stage; label: string; short: string }[] = [
  { key: "find", label: "Find businesses", short: "Find" },
  { key: "check", label: "Check their sites", short: "Check" },
  { key: "done", label: "Drafts ready", short: "Drafts" },
];

function RunProgress({ state }: { state: RunState }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const p = runProgress(state, now, state.example ? Math.max(1, state.leads?.length ?? 3) : AT_ONCE);
  // Never let the bar slide back when the estimate changes (same run only).
  const percent = steady(state.startedAt ?? 0, p.percent);
  const at = STAGES.findIndex((s) => s.key === p.stage);
  const title = p.stage === "find" ? "Finding businesses" : p.stage === "check" ? `Checking sites · ${p.checked} of ${p.total} done` : "Finishing up";
  return (
    <section aria-label="Progress" className="settle rounded-card border border-border bg-card p-4 sm:p-5 lg:sticky lg:top-20 lg:z-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="min-w-0 text-[15px] font-bold">{title}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          <span className="font-bold text-foreground">{percent}%</span>
          {p.secondsLeft !== null && <> · {timeLeftText(p.secondsLeft)}</>}
        </p>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%, ${timeLeftText(p.secondsLeft).toLowerCase()}`}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"
      >
        <div className="run-bar h-full rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${Math.max(3, percent)}%` }} />
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-2 text-[12.5px]">
        {STAGES.map((s, i) => (
          <li key={s.key} className={cn("flex min-w-0 items-center gap-1.5", i > at ? "text-muted-foreground" : "font-semibold")}>
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold tabular-nums",
                i < at ? "border-ok-ink bg-ok-ink text-background" : i === at ? "border-foreground" : "border-border",
              )}
            >
              {i < at ? <Check className="size-3" strokeWidth={3} /> : i + 1}
            </span>
            <span className="min-w-0 truncate">
              <span className="sm:hidden">{s.short}</span>
              <span className="max-sm:hidden">{s.label}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 text-xs text-muted-foreground">You can open other pages while it runs. It keeps going, and Pip tells you when it&apos;s done.</p>
    </section>
  );
}
