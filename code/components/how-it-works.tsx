"use client";

import { useEffect, useRef } from "react";
import { ArrowUp, Check, Send } from "lucide-react";
import { Mark } from "@/components/mark";
import { PipFigure, type PipMood } from "@/components/pip/pip-figure";
import { BlurWords, Curtain, FillText, useActiveStep, useScrollLine } from "@/components/scroll-fx";
import { cn } from "@/lib/utils";

// Clients, before any businesses: under the search box, Pip tells "how it
// works" as a short story in simple words, which you scroll through like a
// product page (ideas from erdoslab.org, taikisato.com and rh.design; the
// code is our own). Beside each picture, Pip says one line in a bubble:
// 1. A heading that comes into focus word by word, second half in grey.
// 2. A big sentence that fills in word by word as you scroll past it.
// 3. On laptops, the five steps scroll on the left while a picture of the
//    current step stays on the right and changes as you read; a thin line
//    fills beside the steps. On phones, each step has its picture under it.
// 4. A dark closing panel that opens out as it comes in, with a button back
//    up to the form.
// The numbers in the pictures are made-up examples, shown as examples.

// Pip tells it (6 Dec: "Pip explaining in very simple words, like a story").
// `says` is Pip's short line in the speech bubble beside the picture.
const STEPS: { title: string; text: string; says: string; mood: PipMood; picture: React.ReactNode }[] = [
  {
    title: "I find businesses near you",
    text: "You pick a kind of business and a city. I look for them on the web and read each one's website.",
    says: "Found a few. Now their websites.",
    mood: "look",
    picture: <FindPicture />,
  },
  {
    title: "I check if their website is slow",
    text: "I open each website on a phone and time it with Google. If it's slow or broken, I note the number.",
    says: "9 seconds to open? Way too slow!",
    mood: "thinking",
    picture: <MeasurePicture />,
  },
  {
    title: "I make a small fix",
    text: "I make a faster copy of their home page and put it on a private page, so they can see the difference for themselves.",
    says: "Now it opens in about 2 seconds.",
    mood: "happy",
    picture: <FixPicture />,
  },
  {
    title: "I write the email for you",
    text: "I write a short email in your words: what's wrong, and the fix.",
    says: "Here's your email.",
    mood: "talking",
    picture: <DraftPicture />,
  },
  {
    title: "You say yes, then it goes",
    text: "You press Approve, and it goes from your own Gmail. 15 a day at most, and follow-ups stop when they reply.",
    says: "Your turn.",
    mood: "wink",
    picture: <ApprovePicture />,
  },
];

// Pip and its line for one step, in a speech bubble.
function PipSays({ step, size = 56 }: { step: number; size?: number }) {
  const s = STEPS[step];
  return (
    <div className="flex items-end gap-3">
      <div className="shrink-0">
        <PipFigure mood={s.mood} size={size} />
      </div>
      <p key={step} className="pp-pip-says relative mb-2 rounded-2xl rounded-bl-md border border-border bg-card px-4 py-2.5 text-[15px] leading-snug font-semibold shadow-card">
        {s.says.split(" ").map((w, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties}>
            {w}{" "}
          </span>
        ))}
      </p>
    </div>
  );
}

const two = (n: number) => String(n).padStart(2, "0");

export function HowItWorks({ startId }: { startId?: string }) {
  const { refs, active } = useActiveStep(STEPS.length);
  const line = useScrollLine();
  const root = useRef<HTMLElement>(null);

  // Phones: each step slides up the first time it scrolls into view.
  useEffect(() => {
    const rows = root.current?.querySelectorAll<HTMLElement>("[data-step]");
    if (!rows?.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.seen = "true";
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    rows.forEach((r) => io.observe(r));
    return () => io.disconnect();
  }, []);

  function backToForm() {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (startId) document.getElementById(startId)?.focus({ preventScroll: true });
  }

  return (
    <section ref={root} className="mx-auto mt-20 w-full max-w-[1080px] lg:mt-32">
      <p className="text-center text-[11px] font-bold tracking-[0.34em] text-muted-foreground uppercase">How it works</p>
      <BlurWords
        as="h2"
        text="Hi, I'm Pip. Here's how I find you clients,"
        muted="in five easy steps."
        className="mx-auto mt-4 max-w-[760px] text-center text-balance text-[30px] leading-[1.08] font-extrabold tracking-[-0.035em] sm:text-[40px] lg:text-[52px]"
      />

      <FillText
        text="Lots of small shops and clinics have slow or broken websites. I find them, check the sites, and help you write to them."
        strong={["yes."]}
        className="mx-auto mt-14 max-w-[860px] text-center text-[22px] leading-[1.35] font-semibold tracking-[-0.02em] sm:text-[26px] lg:mt-20 lg:text-[34px]"
      />

      <div className="mt-16 grid gap-10 md:mt-24 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-14 lg:gap-20">
        {/* The steps. On laptops, a thin line on the left fills as you read. */}
        <div ref={line} className="relative">
          <div aria-hidden className="absolute top-0 bottom-0 left-0 hidden w-px bg-border md:block">
            <div className="pp-rail h-full w-px bg-foreground" />
          </div>
          <ol className="flex flex-col gap-14 md:gap-0">
            {STEPS.map((s, i) => (
              <li key={s.title} data-step className="pp-scroll-in md:flex md:min-h-[70vh] md:items-center md:pl-10 lg:pl-14">
                <div
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  data-index={i}
                  className={cn("min-w-0 transition-opacity duration-500", active === i ? "md:opacity-100" : "md:opacity-30")}
                >
                  <span className="text-sm font-bold text-muted-foreground tabular-nums">({two(i + 1)})</span>
                  <h3 className="mt-2 text-[24px] leading-tight font-extrabold tracking-[-0.025em] lg:text-[32px]">{s.title}</h3>
                  <p className="mt-3 max-w-[440px] text-[15px] leading-relaxed text-muted-foreground lg:text-[17px]">{s.text}</p>
                </div>
                <div className="mt-6 md:hidden">
                  <PipSays step={i} size={44} />
                  <div className="mt-3">{s.picture}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Laptops: the picture of the step you're reading, held in place. */}
        <div aria-hidden className="hidden md:block">
          <div className="sticky top-[calc(50vh-200px)]">
            <div className="mb-5 flex items-end justify-between gap-4 border-b border-border pb-4">
              <PipSays step={active} />
              <span className="shrink-0 pb-2 text-sm font-semibold text-muted-foreground tabular-nums">
                Step {active + 1} of {STEPS.length}
              </span>
            </div>
            <div className="grid">
              {STEPS.map((s, i) => (
                <div key={s.title} className="pp-shot col-start-1 row-start-1 self-center" data-state={i === active ? "on" : i < active ? "past" : "next"}>
                  {s.picture}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Curtain className="mt-20 px-6 py-14 text-center sm:px-10 lg:mt-28 lg:py-24">
        <p className="text-[11px] font-bold tracking-[0.34em] uppercase opacity-60">Your call, always</p>
        <h3 className="mx-auto mt-4 max-w-[680px] text-[30px] leading-[1.08] font-extrabold tracking-[-0.035em] sm:text-[40px] lg:text-[52px]">You send it, from your own Gmail.</h3>
        <p className="mx-auto mt-4 max-w-[480px] text-[15px] opacity-70 lg:text-base">Pick a kind of business and a city at the top. I do the first four steps. The last one is yours.</p>
        <button
          type="button"
          onClick={backToForm}
          className="press mt-8 inline-flex items-center gap-2 rounded-full bg-primary-foreground px-6 py-3 text-sm font-bold text-primary transition-opacity hover:opacity-85"
        >
          <ArrowUp className="size-4" /> Find businesses
        </button>
      </Curtain>
    </section>
  );
}

// ---- The pictures: small drawings of the app at each step ----------------
// Parts marked pp-st come in one by one, and pp-bar bars grow, when the
// picture becomes the current one on laptops.

const at = (i: number) => ({ "--i": i }) as React.CSSProperties;

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="relative rounded-card border border-border bg-card p-5 pt-10 shadow-card" aria-label={label} role="img">
      <span className="absolute top-3 right-3 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Example</span>
      {children}
    </div>
  );
}

function FindPicture() {
  const rows = [
    ["Sunrise Dental", "Dharampeth", "sunrisedental.in"],
    ["Smile Care Clinic", "Sitabuldi", "smilecarengp.com"],
    ["Ortho Plus", "Civil Lines", "orthoplus.co.in"],
  ];
  return (
    <Frame label="Example: three dental clinics found in Nagpur">
      <p className="mb-3 text-xs font-bold tracking-[0.06em] text-muted-foreground uppercase">Dental clinics · Nagpur</p>
      <ul className="pp-st flex flex-col gap-2">
        {rows.map(([name, area, site], i) => (
          <li key={name} style={at(i)} className="flex items-center gap-3 rounded-xl bg-muted px-3.5 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-sm font-bold">{name[0]}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{name}</span>
              <span className="block truncate text-[13px] text-muted-foreground">
                {area} · {site}
              </span>
            </span>
            <Check className="size-4 shrink-0 text-ok-ink" />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function MeasurePicture() {
  return (
    <Frame label="Example: the site takes 9.1 seconds to open on a phone">
      <div className="pp-st flex items-center gap-5">
        <div style={at(0)} className="flex h-36 w-[76px] shrink-0 flex-col rounded-[18px] border-[3px] border-foreground/80 p-1.5">
          <div className="mx-auto mb-1.5 h-1 w-6 rounded-full bg-foreground/30" />
          <div className="flex-1 rounded-[10px] bg-muted">
            <div className="h-full w-[38%] rounded-[10px] bg-foreground/15" />
          </div>
        </div>
        <div style={at(1)} className="min-w-0">
          <p className="text-[44px] leading-none font-extrabold tracking-tight tabular-nums">
            <Mark>9.1 s</Mark>
          </p>
          <p className="mt-2 text-[15px] font-semibold">to open on a phone</p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Google PageSpeed, measured. Most people leave after 3 s.</p>
        </div>
      </div>
    </Frame>
  );
}

function FixPicture() {
  const bars = [
    { label: "Their site now", s: 9.1, w: "100%", cls: "bg-foreground/25" },
    { label: "With your fix", s: 2.3, w: "25%", cls: "bg-ok" },
  ];
  return (
    <Frame label="Example: from 9.1 seconds to 2.3 seconds">
      <div className="pp-st flex flex-col gap-4">
        {bars.map((b, i) => (
          <div key={b.label} style={at(i)}>
            <div className="mb-1.5 flex items-baseline justify-between text-sm">
              <span className="font-semibold">{b.label}</span>
              <span className="font-bold tabular-nums">
                <Mark>{b.s} s</Mark>
              </span>
            </div>
            <div className="h-3 rounded-full bg-muted">
              <div className={cn("pp-bar h-3 rounded-full", b.cls)} style={{ width: b.w }} />
            </div>
          </div>
        ))}
        <p style={at(2)} className="rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-muted-foreground">
          Shown on their own private page: pitch-proof.vercel.app/p/sunrise-dental
        </p>
      </div>
    </Frame>
  );
}

function DraftPicture() {
  return (
    <Frame label="Example: a short email draft">
      <div className="pp-st flex flex-col gap-2 text-[14px]">
        <p style={at(0)} className="flex gap-3 border-b border-border pb-2">
          <span className="w-14 text-muted-foreground">To</span> Dr Rao, Sunrise Dental
        </p>
        <p style={at(1)} className="flex gap-3 border-b border-border pb-2">
          <span className="w-14 text-muted-foreground">Subject</span> <span className="font-semibold">Your site on phones</span>
        </p>
        <p style={at(2)} className="leading-relaxed">
          Hi Dr Rao, your website takes <Mark>9.1 s</Mark> to open on a phone. I made a version that opens in <Mark>2.3 s</Mark>, without changing how it looks…
        </p>
        <div style={at(3)} className="mt-1 flex flex-wrap gap-1.5 text-[12px]">
          {["60–130 words", "No banned phrases", "Easy way to say no"].map((c) => (
            <span key={c} className="flex items-center gap-1 rounded-full border border-border px-2 py-0.5">
              <Check className="size-3 text-ok-ink" strokeWidth={3} /> {c}
            </span>
          ))}
        </div>
      </div>
    </Frame>
  );
}

function ApprovePicture() {
  return (
    <Frame label="Example: the Approve and send button">
      <div className="pp-st flex flex-col items-center gap-4 py-3 text-center">
        <span style={at(0)} className="flex size-14 items-center justify-center rounded-full bg-ok text-white">
          <Check className="size-7" strokeWidth={3} />
        </span>
        <span style={at(1)} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">
          <Send className="size-4" /> Approve and send
        </span>
        <p style={at(2)} className="max-w-[260px] text-[13px] text-muted-foreground">
          From your own Gmail. Replies land in your inbox.
        </p>
      </div>
    </Frame>
  );
}
