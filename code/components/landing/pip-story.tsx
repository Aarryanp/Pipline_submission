"use client";

import { useEffect, useRef, useState } from "react";
import { Check, FileText, Mail, Users } from "lucide-react";
import { STORY_LINES } from "@/lib/pip";
import { cn } from "@/lib/utils";
import { Mark } from "@/components/mark";
import { PipFigure, type PipMood } from "@/components/pip/pip-figure";

// The welcome page's story (6 Dec): Pip sits on one side and tells the
// problem and the fix in plain words, one part at a time, with its own
// gestures (no voice), while the picture on the other side changes. The
// resume and opportunities come first, because that's the heart of the app.
// Each part has its own kind of motion (ideas from Aarryan's references,
// our own code):
//   0 Riya           heading comes into focus from a blur, two-tone
//   1 40 applies     cards drop in, then each says "No reply"; dark page
//   2 resume (ATS)   score counts up, skill bars fill in rank order
//   3 opportunities  cards slide in from the side, fit rings fill
//   4 my apps        cards are dealt into three columns
//   5 Brief2Proof    a checklist ticks itself off
//   6 team + check   teammates pop in, each rule gets its verdict
//   7 clients        steps light up one by one along a line
//   8 the email      words fill in word by word, Approve waits
//   9 the end        ready to try
// The part in the middle of the screen is "on".

// Phones: a short label on top of each card, so it's clear what it shows.
const KICKERS = ["Meet Riya", "The problem", "Step 1 · Resume check", "Step 2 · Openings that fit", "Step 3 · Track every application", "Step 4 · Hackathon rules", "Step 5 · Check before you submit", "Step 6 · Find clients", "Step 7 · The email", "Your turn"];
const MOODS: PipMood[] = ["wave", "sad", "thinking", "happy", "look", "talking", "wink", "look", "talking", "happy"];
const DARK = new Set([1]);

// Phones (7 Dec): the parts are a stack of screens. Pip's bar stays pinned
// at the top, each part pins under it, and the next one slides up over it
// like a new card while the one underneath sinks back (scale, dim). So every
// screen is full and something moves with every swipe.
const PHONE = "(max-width: 899px)";

export function PipStory() {
  const [on, setOn] = useState(-1);
  const parts = useRef<(HTMLElement | null)[]>([]);
  const root = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // Laptop: the part in the middle of the screen is "on".
  useEffect(() => {
    const phone = window.matchMedia(PHONE);
    const io = new IntersectionObserver(
      (entries) => {
        if (phone.matches) return;
        for (const e of entries) if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.part));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    parts.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // Phone: the stack. The part that has slid up past the middle is "on", and
  // each part underneath gets --k (0 to 1: how far the next card covers it).
  useEffect(() => {
    const phone = window.matchMedia(PHONE);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const els = parts.current.filter(Boolean) as HTMLElement[];
        if (!phone.matches || !els.length) return;
        const stick = (bar.current?.getBoundingClientRect().bottom ?? 0) + 0;
        const h = Math.max(1, window.innerHeight - stick);
        let cur = -1;
        els.forEach((el, i) => {
          const top = el.getBoundingClientRect().top;
          if (top < stick + h * 0.5) cur = i;
          const next = els[i + 1];
          const k = next ? Math.min(1, Math.max(0, 1 - (next.getBoundingClientRect().top - stick) / h)) : 0;
          el.style.setProperty("--k", still ? "0" : k.toFixed(3));
        });
        setOn(cur);
      });
    };
    // A card whose picture doesn't fit a short screen gets data-tight
    // (smaller words, fewer rows), measured again whenever the screen changes.
    const fit = () => {
      const els = parts.current.filter(Boolean) as HTMLElement[];
      els.forEach((el) => delete el.dataset.tight);
      if (!phone.matches) return;
      els.forEach((el) => {
        if (el.scrollHeight > el.clientHeight + 1) el.dataset.tight = "true";
      });
    };
    // the pinned bar's height decides where the cards pin
    let lastW = 0;
    let lastH = 0;
    const ro = new ResizeObserver(() => {
      if (bar.current && root.current) root.current.style.setProperty("--ps-bar", `${bar.current.offsetHeight}px`);
      // phones resize while scrolling (the address bar hides), so only re-fit on real changes
      if (window.innerWidth !== lastW || Math.abs(window.innerHeight - lastH) > 120) {
        lastW = window.innerWidth;
        lastH = window.innerHeight;
        fit();
      }
      run();
    });
    if (bar.current) ro.observe(bar.current);
    if (root.current) ro.observe(root.current);
    run();
    window.addEventListener("scroll", run, { passive: true });
    window.addEventListener("resize", run);
    phone.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", run);
      window.removeEventListener("resize", run);
      phone.removeEventListener("change", run);
    };
  }, []);

  const line = on >= 0 ? STORY_LINES[on] : "Hi! I'm Pip. Scroll, and I'll tell you a quick story.";
  const mood: PipMood = on < 0 ? "wave" : MOODS[on];

  return (
    <section ref={root} id="story" className={cn("ps scroll-mt-14", DARK.has(on) && "ps-dark")} aria-label="Pip's story">
      <div className="ps-grid">
        {/* Pip and what Pip is saying: stays put while the pictures change. */}
        <div ref={bar} className="ps-pip">
          <div className="ps-pip-inner">
            <div key={on} className="ps-hop">
              <PipFigure mood={mood} size={84} />
            </div>
            <p key={`l${on}`} className="ps-say" aria-live="polite">
              {line.split(" ").map((w, i) => (
                <span key={i} style={{ ["--i" as string]: i }}>
                  {w}{" "}
                </span>
              ))}
            </p>
            <span className="ps-dots" aria-hidden>
              {STORY_LINES.map((_, i) => (
                <i key={i} className={cn(i <= on && "on")} />
              ))}
            </span>
          </div>
        </div>

        <div className="ps-parts">
          {PARTS.map((Part, i) => (
            <article
              key={i}
              ref={(el) => {
                parts.current[i] = el;
              }}
              data-part={i}
              data-on={on === i || undefined}
              data-past={on > i || undefined}
              className="ps-part"
            >
              <p className="ps-kicker">{KICKERS[i]}</p>
              <div className="ps-line-mobile">
                <span className="ps-mini-pip">
                  <PipFigure mood={MOODS[i]} size={40} />
                </span>
                {STORY_LINES[i]}
              </div>
              <Part on={on === i} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function CountUp({ to, decimals = 0, on }: { to: number; decimals?: number; on: boolean }) {
  const [n, setN] = useState(0);
  const done = useRef(false);
  useEffect(() => {
    if (!on || done.current) return;
    done.current = true;
    const start = performance.now();
    let f = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1100);
      setN(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) f = requestAnimationFrame(tick);
    };
    f = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(f);
  }, [on, to]);
  return <>{n.toFixed(decimals)}</>;
}

// ---------- the pictures, one per part ----------

function Riya() {
  return (
    <div className="ps-focus">
      <h2 className="ps-big">
        A student with real skills. <span>Still no replies.</span>
      </h2>
      <div className="mt-8 flex max-w-sm items-center gap-4 rounded-card bg-card p-5 shadow-card">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[var(--mark)] text-xl font-bold text-[var(--on-mark)]">R</span>
        <div>
          <p className="text-lg font-bold">Riya, 3rd year</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["React", "Figma", "Tailwind"].map((s) => (
              <span key={s} className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">
                {s}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const APPLIED = ["Frontend intern · Bengaluru", "Junior web developer job · Remote", "UI intern · Pune", "React intern · Hyderabad", "Design intern · Mumbai"];
function Applications() {
  return (
    <div className="ps-drop">
      <p className="ps-count">
        <b>40</b> applied · <b>0</b> replies
      </p>
      <ul className="mt-6 flex flex-col gap-2.5">
        {APPLIED.map((t, i) => (
          <li key={t} style={{ ["--i" as string]: i }} className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
            <span className="text-sm font-semibold">{t}</span>
            <span className="ps-noreply">No reply</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SKILLS: [string, number][] = [
  ["React", 92],
  ["Figma", 80],
  ["Tailwind CSS", 74],
  ["TypeScript", 55],
];
function Resume({ on }: { on: boolean }) {
  return (
    <div className="rounded-card bg-card p-6 shadow-card">
      <div className="flex items-center justify-between gap-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <FileText className="size-4" /> riya-resume.pdf
        </p>
        <span className="rounded-full bg-ok-soft px-2.5 py-1 text-xs font-bold text-ok-ink">ATS check</span>
      </div>
      <p className="mt-4 text-[56px] font-extrabold leading-none tracking-tight tabular-nums">
        <Mark>
          <CountUp to={82} on={on} />
          /100
        </Mark>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">How well hiring software can read it</p>
      <ol className="ps-bars mt-6 flex flex-col gap-3">
        {SKILLS.map(([s, v], i) => (
          <li key={s} style={{ ["--i" as string]: i, ["--v" as string]: `${v}%` }}>
            <span className="flex justify-between text-sm font-semibold">
              <span>
                {i + 1}. {s}
              </span>
              <span className="text-muted-foreground">{i < 2 ? "Top skill" : i < 3 ? "Good" : "Learning"}</span>
            </span>
            <span className="ps-bar">
              <i />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const LISTINGS: [string, string, number, string][] = [
  ["Frontend UI internship", "Koimilo · Online · ₹15,000 a month", 96, "Uses your React skill"],
  ["Junior web developer (job)", "Rigbuzz · Pune", 88, "Asks for Figma, which you listed"],
  ["Build for Bharat hackathon", "Unstop · 4 days left", 78, "Teams of 2 to 4"],
];
function Listings() {
  return (
    <div className="ps-rail">
      {LISTINGS.map(([t, o, fit, why], i) => (
        <div key={t} style={{ ["--i" as string]: i, ["--fit" as string]: fit }} className="flex items-center gap-4 rounded-card bg-card p-4 shadow-card">
          <span className="ps-ring">
            <b>{fit}%</b>
          </span>
          <span className="min-w-0">
            <b className="block truncate">{t}</b>
            <span className="block truncate text-sm text-muted-foreground">{o}</span>
            <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-ok-ink">
              <Check className="size-3.5" /> {why}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

const STAGES: [string, string[]][] = [
  ["Saved", ["UI/UX Designer", "Web intern"]],
  ["Applied", ["Frontend UI internship", "Build for Bharat"]],
  ["Selected", ["React intern"]],
];
function Tracker() {
  const order = STAGES.flatMap(([, items]) => items);
  return (
    <div className="ps-deal grid gap-2.5 md:grid-cols-3 md:gap-3">
      {STAGES.map(([stage, items]) => (
        <div key={stage} className="rounded-card bg-muted p-3">
          <p className="px-1 text-sm font-bold">
            {stage} <span className="font-medium text-muted-foreground">{items.length}</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-2 md:mt-3 md:flex-col">
            {items.map((t) => (
              <div key={t} style={{ ["--i" as string]: order.indexOf(t) }} className={cn("rounded-xl bg-card px-3 py-2 text-sm font-semibold break-words shadow-card md:p-3", stage === "Selected" && "ring-2 ring-[#00a05a]")}>
                {t}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const RULES = ["Public GitHub repo with a README", "Demo video, 3 minutes at most", "Pitch deck as a PDF", "Team of 2 to 4 students"];
function Checklist() {
  return (
    <div className="rounded-card bg-card p-5 shadow-card">
      <p className="text-sm font-semibold text-muted-foreground">Campus Build Sprint · what the rules ask for</p>
      <ul className="ps-ticks mt-4 flex flex-col gap-3">
        {RULES.map((r, i) => (
          <li key={r} style={{ ["--i" as string]: i }} className="flex items-center gap-3">
            <span className="ps-tick">
              <Check className="size-3.5" />
            </span>
            <span className="text-[15px]">{r}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TEAM = [
  ["R", "Riya"],
  ["A", "Asha"],
  ["K", "Kabir"],
];
const VERDICTS: [string, "Shown" | "Missing"][] = [
  ["README explains how to run it", "Shown"],
  ["Live link works without signing in", "Shown"],
  ["Demo video", "Missing"],
];
function Team() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-card bg-card p-4 shadow-card">
        <Users className="size-4 text-muted-foreground" />
        <div className="ps-team flex -space-x-2">
          {TEAM.map(([l, name], i) => (
            <span key={name} title={name} style={{ ["--i" as string]: i }} className="flex size-9 items-center justify-center rounded-full bg-foreground text-sm font-bold text-background ring-2 ring-card">
              {l}
            </span>
          ))}
        </div>
        <span className="ml-auto rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">Private team link</span>
      </div>
      <div className="rounded-card bg-card p-5 shadow-card">
        <p className="text-sm font-semibold text-muted-foreground">Checked against the rules: github.com/riya/canteen-app</p>
        <ul className="ps-verdicts mt-3 flex flex-col gap-2.5">
          {VERDICTS.map(([r, v], i) => (
            <li key={r} style={{ ["--i" as string]: i }} className="flex items-center justify-between gap-3 text-[15px]">
              {r}
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", v === "Shown" ? "bg-ok-soft text-ok-ink" : "bg-destructive/10 text-destructive")}>{v}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const EMAIL = "Hi Dr. Kale, I'm Riya, a student in Nagpur. Your clinic's website takes about 9 seconds to open on a phone. I made a faster version of your home page. Can I show you?";
function Email() {
  const words = EMAIL.split(" ");
  return (
    <div className="ps-mail">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <Mail className="size-3.5" /> Draft for Sunrise Dental · in Riya&apos;s words
      </p>
      <p className="ps-fill mt-3 text-[17px] leading-relaxed">
        {words.map((w, i) => (
          <span key={i} style={{ ["--i" as string]: i }}>
            {w}{" "}
          </span>
        ))}
      </p>
      <div className="mt-5 flex gap-2">
        <span className="ps-approve flex-1 rounded-full bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground">Approve and send</span>
        <span className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold">Edit</span>
      </div>
    </div>
  );
}

function End() {
  return (
    <div className="ps-focus">
      <h2 className="ps-big">
        Your resume, the right openings, <span>and Pip by your side.</span>
      </h2>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <a href="/sign-in" className="press rounded-full bg-primary px-6 py-3 text-center font-semibold text-primary-foreground">
          Get started
        </a>
      </div>
    </div>
  );
}

const CHECKS = [
  ["Found clinics in Nagpur with a website", "Olostep search"],
  ["Read each site and found the email", "Olostep"],
  ["Timed Sunrise Dental on a phone: 9.1 s", "Google PageSpeed"],
  ["Skipped the ones with nothing to prove", "no proof, no pitch"],
];
function Clients() {
  return (
    <ol className="ps-route">
      {CHECKS.map(([t, tool], i) => (
        <li key={t} style={{ ["--i" as string]: i }}>
          <span className="ps-route-dot" />
          <span>
            <b className="block text-[16px]">{t}</b>
            <span className="text-sm text-muted-foreground">by {tool}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

const PARTS: ((p: { on: boolean }) => React.ReactNode)[] = [Riya, Applications, Resume, Listings, Tracker, Checklist, Team, Clients, Email, End];
