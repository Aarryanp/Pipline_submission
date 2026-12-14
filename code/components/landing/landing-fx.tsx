"use client";

import { Fragment, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// Scroll transitions for the welcome page (5 Dec, from taikisato.com as an
// idea only; all code is our own). Each one moves differently, so the page
// doesn't scroll the same way all the way down:
// - StackedHero: the top section stays put and sinks back while the rest of
//   the page slides up over it like a sheet of paper.
// - MaskTitle: a heading whose words rise up from behind a line.
// - Wipe: a block that is uncovered from the bottom up.
// - Drift: a block that moves a little slower or faster than the page.
// - BigLine: one huge line of words that slides sideways as you scroll.
// Everything stays still for people who ask their device for less motion.

function useScroll(fn: () => void) {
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

function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.dataset.seen = "true";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function StackedHero({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScroll(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--p", clamp(window.scrollY / Math.max(1, el.offsetHeight)).toFixed(3));
  });
  return (
    <div ref={ref} className="lx-hero">
      {children}
    </div>
  );
}

export function MaskTitle({ text, as: Tag = "h2", className }: { text: string; as?: "h1" | "h2" | "h3"; className?: string }) {
  const ref = useSeen<HTMLHeadingElement>();
  const words = text.split(" ");
  return (
    <Tag ref={ref} className={cn("lx-mask", className)} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="lx-mask-w" aria-hidden>
            <span style={{ ["--i" as string]: i }}>{w}</span>
          </span>{" "}
        </Fragment>
      ))}
    </Tag>
  );
}

export function Wipe({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={cn("lx-wipe", className)} style={{ ["--d" as string]: `${delay}ms` }}>
      {children}
    </div>
  );
}

export function Drift({ children, speed = 0.12, className }: { children: React.ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useScroll(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const off = (r.top + r.height / 2 - window.innerHeight / 2) * speed;
    el.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`;
  });
  return (
    <div ref={ref} className={cn("will-change-transform", className)}>
      {children}
    </div>
  );
}

export function BigLine({ words, reverse = false }: { words: string[]; reverse?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useScroll(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const p = clamp((window.innerHeight - r.top) / (window.innerHeight + r.height));
    el.style.setProperty("--p", p.toFixed(3));
  });
  const row = [...words, ...words, ...words];
  return (
    <div ref={ref} className={cn("lx-line", reverse && "rev")} aria-hidden>
      <div className="lx-line-row">
        {row.map((w, i) => (
          <span key={i}>
            {w}
            <i>✓</i>
          </span>
        ))}
      </div>
    </div>
  );
}

// A block that only marks itself as seen (its CSS does the rest).
export function Seen({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
