"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { BlurWords } from "@/components/scroll-fx";

// A band of numbers, like a product page's stats section. At the top: the
// title with one plain sentence under it, and one button. Then four columns
// split by thin lines, each built the same way so they line up:
//   the big number (counts up when the band comes into view)
//   what it means, in words (or, with `name`, the one thing it points at,
//   like the best match's title, in big letters)
//   which tool did it
//   a small breakdown with its own labels and numbers, so it can be read
//   without guessing (no unlabelled bars).
// Pointing at a column (or tabbing to it) "splashes" it (6 Dec): dark ink
// spreads out from the pointer and flips the column's colours, the number
// pops, and a plain sentence (`hint`) says exactly what the number means.
// On phones, where you can't point, that sentence is simply shown.
// With `flow`, small arrows between the columns show that each step feeds
// the next. Every number is real data passed in; nothing here is made up.

export type BandChart =
  // Labelled rows, each with a bar and its number. `strong` rows are drawn dark.
  | { type: "rows"; rows: { label: string; value: number; strong?: boolean }[] }
  // One dot per item, the first `filled` dark, with a caption like "8 of 10".
  | { type: "dots"; total: number; filled: number; caption: string }
  // A 0–100 bar with a line at `line` (e.g. where a good fit starts).
  | { type: "meter"; value: number; line?: number; caption?: string };

export type BandStat = {
  value: number;
  unit?: string;
  label: string;
  by: string;
  href: string;
  // One plain sentence: what exactly this number counts.
  hint?: string;
  // The one thing this number is about (e.g. the best match's title), shown
  // big so it stands out more than the chart under it.
  name?: string;
  chart?: BandChart;
};

export function StatsBand({
  title,
  note,
  action,
  stats,
  example = false,
  flow = false,
  index = 0,
}: {
  title: string;
  note: string;
  action?: { href: string; label: string };
  stats: BandStat[];
  example?: boolean;
  flow?: boolean;
  index?: number;
}) {
  const root = useRef<HTMLElement>(null);
  const id = useId();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The ink starts where the pointer comes in, and shrinks back to where it
  // leaves. Set straight on the element, so nothing re-renders.
  const aim = (e: React.PointerEvent<HTMLLIElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
  };

  return (
    <section ref={root} data-band style={{ "--i": index } as React.CSSProperties} className="settle mb-5 rounded-card border border-border bg-card p-4 sm:p-5 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <BlurWords text={title} className="text-[19px] leading-tight font-extrabold tracking-[-0.02em] sm:text-[22px] lg:text-[28px]" />
            {example && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Example</span>}
          </div>
          <p className="mt-1.5 max-w-[560px] text-[14px] text-muted-foreground sm:text-[15px]">{note}</p>
          <p className="pp-splash-cue mt-1 text-[13px] text-muted-foreground max-lg:hidden">Point at a box to see what its number means.</p>
        </div>
        {action && (
          <Link
            href={action.href}
            transitionTypes={["nav-forward"]}
            className="press inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            {action.label} <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>

      {/* Laptop: four columns whose parts sit on the same lines (subgrid).
          Phone (6 Dec): a compact 2 by 2 grid, number on top, no charts. The list runs
          edge to edge of the card, so a splashed column fills its full width. */}
      <ol className="mt-5 -mx-4 grid grid-cols-2 border-t border-border sm:-mx-5 lg:mt-8 lg:-mx-8 lg:grid-cols-4 lg:grid-rows-[auto_1fr]">
        {stats.map((s, i) => (
          <li
            key={s.label}
            onPointerEnter={aim}
            onPointerLeave={aim}
            className={cn(
              "pp-splash relative min-w-0 border-border bg-card px-4 py-4 max-lg:[&:nth-child(n+3)]:border-t max-lg:[&:nth-child(even)]:border-l sm:px-5 lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-y-0 lg:px-8 lg:pt-6 lg:pb-6",
              "lg:[&:not(:first-child)]:border-l",
            )}
          >
            {flow && i > 0 && (
              <span aria-hidden className="absolute top-[38px] -left-3 z-[3] hidden size-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground lg:flex">
                <ChevronRight className="size-3.5" />
              </span>
            )}
            {/* The whole column is one link (the link's ::after covers it).
                Its focus ring is the splash itself: the whole box turns dark. */}
            <Link
              href={s.href}
              aria-describedby={s.hint ? `${id}-${i}` : undefined}
              className="block outline-none after:absolute after:inset-0 after:z-[4]"
            >
              <span className="pp-splash-num block text-[30px] leading-none font-semibold tracking-[-0.03em] tabular-nums lg:text-[48px]">
                <CountUp to={s.value} run={seen} delay={i * 90} />
                {s.unit && <span className="ml-0.5 text-[16px] font-medium text-muted-foreground lg:text-[24px]">{s.unit}</span>}
              </span>
              <span className="mt-2 block min-w-0 lg:mt-3">
                {s.name ? (
                  <>
                    <span className="flex items-start gap-1.5 text-[14px] leading-tight font-extrabold tracking-[-0.015em] lg:text-[21px]">
                      <span className="line-clamp-2">{s.name}</span>
                      <ArrowRight aria-hidden className="pp-splash-arrow mt-1 size-4 shrink-0" />
                    </span>
                    <span className="mt-1 block text-[12px] text-muted-foreground lg:text-[13px]">
                      {s.label} · {s.by}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex items-center gap-1.5 text-[14px] leading-snug font-semibold lg:text-[15px]">
                      {s.label}
                      <ArrowRight aria-hidden className="pp-splash-arrow size-3.5 shrink-0" />
                    </span>
                    <span className="mt-0.5 block text-[12px] text-muted-foreground lg:text-[13px]">{s.by}</span>
                  </>
                )}
              </span>
            </Link>
            {(s.chart || s.hint) && (
              <div className="pp-splash-body relative mt-4 max-lg:hidden lg:mt-5">
                {s.hint && (
                  <p id={`${id}-${i}`} className="pp-splash-hint">
                    {s.hint}
                  </p>
                )}
                {s.chart && (
                  <div className="pp-splash-chart">
                    <Chart chart={s.chart} run={seen} delay={i * 90} />
                  </div>
                )}
              </div>
            )}
            <span aria-hidden className="pp-splash-ink" />
          </li>
        ))}
      </ol>
    </section>
  );
}

// The number, counting up from 0 with a soft ease-out once the band is seen
// (or straight away, when used on its own, like on Results).
export function CountUp({ to, run = true, delay = 0 }: { to: number; run?: boolean; delay?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || to === 0) {
      const id = requestAnimationFrame(() => setN(to));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    const start = performance.now() + delay;
    const ms = 900 + Math.min(600, to * 8);
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / ms));
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, run, delay]);
  return <>{n.toLocaleString("en-IN")}</>;
}

// The small breakdowns. Bars grow in after the number starts counting.
function Chart({ chart, run, delay }: { chart: BandChart; run: boolean; delay: number }) {
  const ease = "cubic-bezier(0.2, 0.7, 0.2, 1)";

  if (chart.type === "rows") {
    const max = Math.max(1, ...chart.rows.map((r) => r.value));
    return (
      <ul className="flex flex-col gap-1.5">
        {chart.rows.map((r, i) => (
          <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_2ch] items-center gap-2.5 text-[13px]">
            <span className={cn("truncate", r.strong === false ? "text-muted-foreground" : "")}>{r.label}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
              <span
                className={cn("block h-full rounded-full", r.strong === false ? "bg-foreground/30" : "bg-foreground")}
                style={{ width: run && r.value ? `${Math.max(4, (r.value / max) * 100)}%` : "0%", transition: `width 700ms ${ease} ${delay + 200 + i * 60}ms` }}
              />
            </span>
            <span className="text-right font-semibold tabular-nums">{r.value}</span>
          </li>
        ))}
      </ul>
    );
  }

  if (chart.type === "dots") {
    const total = Math.min(chart.total, 30);
    const filled = Math.round((chart.filled / Math.max(1, chart.total)) * total);
    return (
      <div>
        <div className="flex flex-wrap gap-[5px]" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn("size-[9px] rounded-full", i < filled ? "bg-foreground" : "bg-foreground/15")}
              style={{ opacity: run ? 1 : 0, transform: run ? "none" : "scale(0.4)", transition: `opacity 300ms ease ${delay + 200 + i * 25}ms, transform 400ms ${ease} ${delay + 200 + i * 25}ms` }}
            />
          ))}
        </div>
        <p className="mt-2 text-[13px] text-muted-foreground">{chart.caption}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="relative h-2 rounded-full bg-foreground/10">
        <div className="h-full rounded-full bg-foreground" style={{ width: run ? `${chart.value}%` : "0%", transition: `width 900ms ${ease} ${delay + 200}ms` }} />
        {chart.line !== undefined && <span aria-hidden className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-card ring-1 ring-foreground/40" style={{ left: `${chart.line}%` }} />}
      </div>
      <div className="relative mt-1.5 flex justify-between text-[12px] text-muted-foreground tabular-nums" aria-hidden>
        <span>0%</span>
        {chart.line !== undefined && (
          <span className="absolute top-0 -translate-x-1/2" style={{ left: `${chart.line}%` }}>
            {chart.line}%
          </span>
        )}
        <span>100%</span>
      </div>
      {chart.caption && <p className="mt-1 text-[13px] text-muted-foreground">{chart.caption}</p>}
    </div>
  );
}

// While the data loads: the same frame with grey blocks.
export function StatsBandLoading({ title }: { title: string }) {
  return (
    <section className="mb-5 rounded-card border border-border bg-card p-5 lg:p-8" aria-busy="true">
      <h2 className="text-[22px] leading-tight font-extrabold tracking-[-0.02em] lg:text-[28px]">{title}</h2>
      <div className="mt-6 grid grid-cols-1 gap-4 lg:mt-8 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-[96px] rounded-xl lg:h-[190px]" />
        ))}
      </div>
    </section>
  );
}
