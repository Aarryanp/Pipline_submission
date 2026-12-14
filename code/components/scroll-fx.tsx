"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// Scroll motion used across the app, inspired by three sites Aarryan picked
// (ideas only, all code is our own):
// - BlurWords: a heading whose words come into focus one by one, from a soft
//   blur, with an optional second part in grey (rh.design's headings).
// - FillText: a big paragraph whose words go from faint to full as you
//   scroll past it, like reading along (erdoslab.org's statement).
// - Curtain: a dark panel that opens up from a rounded inset as it scrolls
//   in, so the page changes from light to dark (taikisato.com's sections).
// Everything stays still for people who ask their device for less motion.

// Runs `fn` with a fresh measurement on every scroll and resize, at most once
// per frame. `fn` writes straight to the element's style, so scrolling never
// re-renders React.
function useScrollFrame(fn: () => void) {
  const saved = useRef(fn);
  useEffect(() => {
    saved.current = fn;
  });
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => saved.current());
    };
    run();
    window.addEventListener("scroll", run, { passive: true });
    window.addEventListener("resize", run);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", run);
      window.removeEventListener("resize", run);
    };
  }, []);
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

// Marks an element as seen (data-seen="true") the first time it scrolls into
// view. The CSS then plays its entrance.
function useSeen<T extends HTMLElement>(eager: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || eager) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.dataset.seen = "true";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [eager]);
  return ref;
}

// Splits text into words, keeping the spaces between them so lines still wrap.
function words(text: string) {
  return text.split(/\s+/).filter(Boolean);
}

type Tag = "h1" | "h2" | "h3" | "p" | "span";

// A heading whose words sharpen into place one after another. `muted` is an
// optional second part shown in grey, right after the first. `eager` plays it
// straight away (for the title at the top of a screen); otherwise it plays
// the first time it scrolls into view.
export function BlurWords({
  text,
  muted,
  as: Tag = "h2",
  eager = false,
  className,
}: {
  text: string;
  muted?: string;
  as?: Tag;
  eager?: boolean;
  className?: string;
}) {
  const ref = useSeen<HTMLHeadingElement>(eager);
  const first = words(text);
  const second = muted ? words(muted) : [];
  return (
    <Tag ref={ref} aria-label={muted ? `${text} ${muted}` : text} data-seen={eager ? "true" : undefined} className={cn("pp-words", className)}>
      {first.map((w, i) => (
        <span key={`a${i}`} aria-hidden>
          <span className="w" style={{ "--w": i } as React.CSSProperties}>
            {w}
          </span>{" "}
        </span>
      ))}
      {second.map((w, i) => (
        <span key={`b${i}`} aria-hidden className="text-muted-foreground">
          <span className="w" style={{ "--w": first.length + i } as React.CSSProperties}>
            {w}
          </span>{" "}
        </span>
      ))}
    </Tag>
  );
}

// A paragraph that fills in word by word while it scrolls from the lower
// part of the screen towards the top. Words listed in `strong` are bold.
// With `pin`, the paragraph stays put in the middle of the screen while you
// scroll, and the fill takes a little longer.
export function FillText({ text, strong = [], pin = false, className }: { text: string; strong?: string[]; pin?: boolean; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const list = words(text);
  const bare = (w: string) => w.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  const bold = new Set(strong.map(bare));

  useScrollFrame(() => {
    const el = outer.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = pin ? clamp(-r.top / Math.max(1, r.height - vh)) : clamp((vh * 0.88 - r.top) / (vh * 0.55));
    el.style.setProperty("--p", p.toFixed(3));
  });

  const body = (
    <p aria-label={text} className={cn("pp-fill", className)} style={{ "--n": list.length } as React.CSSProperties}>
      {list.map((w, i) => (
        <span key={i} aria-hidden>
          <span className={cn("w", bold.has(bare(w)) && "font-extrabold")} style={{ "--k": i } as React.CSSProperties}>
            {w}
          </span>{" "}
        </span>
      ))}
    </p>
  );

  if (!pin) {
    return (
      <div ref={outer} className="pp-fill-root">
        {body}
      </div>
    );
  }
  return (
    <div ref={outer} className="pp-fill-root relative h-[200vh] motion-reduce:h-auto">
      <div className="sticky top-0 flex min-h-dvh items-center motion-reduce:static motion-reduce:min-h-0">{body}</div>
    </div>
  );
}

// A dark panel that opens out from a smaller rounded shape as it scrolls in,
// and its contents rise into place. Use for the closing part of a page.
export function Curtain({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollFrame(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    el.style.setProperty("--p", clamp((vh - r.top) / (vh * 0.6)).toFixed(3));
  });
  return (
    <div ref={ref} className={cn("pp-curtain bg-primary text-primary-foreground", className)}>
      <div className="pp-curtain-body">{children}</div>
    </div>
  );
}

// Which of a list of elements is in the middle band of the screen right
// now (the last one that was, between them). Used by the step story: the picture on the right follows the step
// you're reading on the left.
export function useActiveStep(count: number) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const els = refs.current.slice(0, count).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: "-38% 0px -38% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [count]);
  return { refs, active };
}

// A thin line that fills from top to bottom as you scroll through `target`.
export function useScrollLine() {
  const ref = useRef<HTMLDivElement>(null);
  useScrollFrame(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const mid = window.innerHeight * 0.5;
    el.style.setProperty("--p", clamp((mid - r.top) / Math.max(1, r.height)).toFixed(3));
  });
  return ref;
}
