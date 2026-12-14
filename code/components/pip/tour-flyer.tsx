"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { PipFigure, type PipMood } from "./pip-figure";

// The tour's spotlight (6 Dec, reworked after Aarryan's notes):
// - A yellow box with the same soft round corners as the part it lights,
//   hugging it closely.
// - It glides from part to part (and from screen to screen) instead of
//   jumping: every frame it moves a little closer to where it should be.
// - "Focus" steps (the menu) blur and dim everything else. Screen steps
//   don't darken anything: the box just moves around.
// - One card, which also glides, with Pip sitting on its corner.

type Box = { x: number; y: number; w: number; h: number; r: number };

// The first match that's actually on screen (a page that is still loading
// can hold hidden copies).
function pick(sel?: string): Element | null {
  if (!sel) return null;
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

// Parts inside fixed bars (the menu) are always on screen. Anything else is
// brought into view: on phones near the top (the card sits at the bottom).
function bringIntoView(el: Element) {
  if (el.closest("header, nav, .tour-demo")) return;
  const b = el.getBoundingClientRect();
  if (window.innerWidth < 640) {
    window.scrollTo({ top: Math.max(0, b.top + window.scrollY - 84), behavior: "smooth" });
    return;
  }
  el.scrollIntoView({ block: b.height > window.innerHeight * 0.6 ? "start" : "center", behavior: "smooth" });
}

// The dimmed, blurred layer with a round-cornered hole (an SVG mask).
function holeMask(vw: number, vh: number, b: Box) {
  const { x, y, w, h } = b;
  const r = Math.min(b.r, w / 2, h / 2);
  const d = `M0 0H${vw}V${vh}H0Z M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${vw}' height='${vh}'><path fill-rule='evenodd' d='${d}'/></svg>`)}")`;
}

const PIP = 60;
const CARD = 320;
const PAD = 6;

export function TourFlyer({
  index,
  total,
  title,
  line,
  at,
  focus,
  nextTitle,
  mood,
  level,
  onBack,
  onNext,
  onSkip,
}: {
  index: number;
  total: number;
  title: string;
  line: string;
  at?: string;
  focus?: boolean;
  nextTitle?: string;
  mood: PipMood;
  level: number;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}) {
  const veil = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const pip = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const target = useRef<Element | null>(null);
  // Where the box is drawn now, and Pip; both ease toward their goal.
  const now = useRef<Box | null>(null);
  // Once the box has reached its part it sticks to it exactly (also while the
  // page scrolls); a new step lets it glide again.
  const locked = useRef(false);
  const pipAt = useRef<{ x: number; y: number } | null>(null);
  // The card's place (only changes when the goal moves, so few re-renders).
  const [place, setPlace] = useState<{ x: number; y: number; phone: boolean; top: boolean } | null>(null);

  // Find this step's part (screens stream in, so keep looking for a few
  // seconds; the screen's title stands in meanwhile).
  const atRef = useRef(at);
  useEffect(() => {
    atRef.current = at;
  }, [at]);
  useEffect(() => {
    // No part yet (the next screen is still loading): stay where we are.
    if (!at) return;
    target.current = null;
    locked.current = false;
    let tries = 0;
    let reveal: ReturnType<typeof setTimeout> | undefined;
    // Wait until the screen has finished loading and the part has stayed in
    // the same place for two checks in a row, so the box never lands on a
    // half-drawn screen (phones load slower).
    let last = "";
    const find = setInterval(() => {
      tries++;
      const found = pick(at);
      let el: Element | null = null;
      if (found) {
        const r = found.getBoundingClientRect();
        const spot = `${Math.round(r.top)},${Math.round(r.left)},${Math.round(r.width)},${Math.round(r.height)}`;
        // The tour's pictures are ready at once; only wait for a part that
        // is still moving into place on a real screen.
        if (spot === last || found.closest(".tour-demo")) el = found;
        last = spot;
      }
      if (el || tries > 80) {
        clearInterval(find);
        target.current = el || pick("main h1");
        if (target.current) bringIntoView(target.current);
        // A new screen faded out for the move: fade it back in once the
        // scroll to the part has settled.
        reveal = setTimeout(() => document.documentElement.removeAttribute("data-tour-swap"), 450);
      }
    }, 120);
    return () => {
      clearInterval(find);
      clearTimeout(reveal);
    };
  }, [at, index]);

  // Every frame: measure the part, move the box, the hole, Pip and the card
  // a little closer to it. Same speed for all, so they move as one.
  useEffect(() => {
    let frame = 0;
    const ease = (a: number, b: number, k: number) => a + (b - a) * k;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const phone = vw < 640;
      // The screen redrew (a part replaced after loading): find it again.
      if (target.current && (!target.current.isConnected || target.current.getBoundingClientRect().width === 0)) {
        target.current = pick(atRef.current) ?? target.current;
      }
      const el = target.current?.isConnected ? target.current : null;
      if (!el) return;
      const b = el.getBoundingClientRect();
      const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;
      const cardH = card.current?.offsetHeight ?? 200;

      // Phones: the card sits at the bottom, or at the top when the part is
      // low on the screen (like the bottom menu).
      const low = b.top + b.height / 2 > vh * 0.55 && b.height < vh * 0.5;
      const cardTop = phone && low;
      // Parts of the top bar or menu are never pushed below the bar.
      const inBar = Boolean(el.closest("header, nav")) || el.matches("[data-shot$=-tabs], [data-shot$=-avatar]") && b.top < 70;
      const top = Math.max(b.top - PAD, inBar || (phone && cardTop) ? 0 : 56);
      const floor = phone && !cardTop ? vh - cardH - 20 - PIP * 0.6 : vh - 6;
      const bottom = Math.min(b.bottom + PAD, floor);
      const goal: Box = { x: b.left - PAD, y: top, w: b.width + PAD * 2, h: Math.max(28, bottom - top), r: Math.min(radius + PAD, (b.height + PAD * 2) / 2) };

      // First frame: start as a small dot in the middle (where Pip said hi).
      const cur = now.current ?? { x: vw / 2 - 20, y: vh / 2 - 20, w: 40, h: 40, r: 20 };
      // While a new screen is faded out the box is hidden: put it straight
      // on its part, so it appears in the right place.
      const swapping = document.documentElement.hasAttribute("data-tour-swap");
      const k = 0.16;
      let next: Box = { x: ease(cur.x, goal.x, k), y: ease(cur.y, goal.y, k), w: ease(cur.w, goal.w, k), h: ease(cur.h, goal.h, k), r: ease(cur.r, goal.r, k) };
      if (swapping && target.current) next = goal;
      if (Math.abs(next.x - goal.x) + Math.abs(next.y - goal.y) + Math.abs(next.w - goal.w) + Math.abs(next.h - goal.h) < 2) locked.current = true;
      if (locked.current) next = goal;
      now.current = next;
      if (ring.current) {
        const s = ring.current.style;
        s.transform = `translate(${next.x}px, ${next.y}px)`;
        s.width = `${next.w}px`;
        s.height = `${next.h}px`;
        s.borderRadius = `${Math.min(next.r, next.w / 2, next.h / 2)}px`;
      }
      if (veil.current) {
        const m = holeMask(vw, vh, next);
        veil.current.style.maskImage = m;
        veil.current.style.webkitMaskImage = m;
      }

      // The card: beside the part on laptops, at the bottom or top on phones.
      let cx: number;
      let cy: number;
      if (phone) {
        cx = 12;
        cy = cardTop ? 64 : vh - cardH - 16;
      } else {
        const below = vh - (goal.y + goal.h);
        const above = goal.y - 72;
        cx = Math.max(12, Math.min(vw - CARD - 12, goal.x + Math.min(goal.w, 520) / 2 - CARD / 2 + 40));
        if (below > cardH + 30) cy = goal.y + goal.h + 24;
        else if (above > cardH + 30) cy = goal.y - cardH - 16;
        else if (vw - (goal.x + goal.w) > CARD + 40) {
          cx = goal.x + goal.w + 28;
          cy = Math.max(80, Math.min(vh - cardH - 12, goal.y + 20));
        } else cy = Math.max(80, Math.min(vh - cardH - 12, goal.y + 40));
      }
      setPlace((p) => (p && Math.abs(p.x - cx) < 1 && Math.abs(p.y - cy) < 1 && p.phone === phone && p.top === cardTop ? p : { x: cx, y: cy, phone, top: cardTop }));

      // Pip perches on the card's top right corner.
      const cw = phone ? vw - 24 : CARD;
      const goalPip = { x: cx + cw - PIP - 10, y: cy - PIP * 0.72 };
      const pc = pipAt.current ?? { x: vw / 2 - PIP / 2, y: vh / 2 - PIP };
      const np = { x: ease(pc.x, goalPip.x, 0.12), y: ease(pc.y, goalPip.y, 0.12) };
      pipAt.current = np;
      if (pip.current) pip.current.style.transform = `translate(${np.x}px, ${np.y}px)`;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      {/* Blurs and dims everything but the lit part, only on focus steps. */}
      <div
        ref={veil}
        aria-hidden
        className={cn(
          "fixed inset-0 z-[41] bg-[rgb(8_10_14/0.62)] transition-opacity duration-700 ease-out [mask-size:100%_100%] [-webkit-mask-size:100%_100%]",
          focus ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
      />
      <div ref={ring} aria-hidden className="tour-ring pointer-events-none fixed top-0 left-0 z-[42] border-[2.5px] border-[#ffd84a]" style={{ width: 0, height: 0 }} />
      <div ref={pip} className="pointer-events-none fixed top-0 left-0 z-50" style={{ transform: "translate(-200px, -200px)" }}>
        <div key={index} className="ps-hop">
          <PipFigure mood={mood} volume={level} size={PIP} />
        </div>
      </div>
      <div
        ref={card}
        role="dialog"
        aria-label={`Tour, step ${index + 1} of ${total}`}
        className={cn(
          "tour-card fixed z-50 flex flex-col gap-3 rounded-3xl border border-border bg-card p-4 pt-5 shadow-2xl transition-[left,top] duration-700 ease-[cubic-bezier(.45,0,.2,1)]",
          place?.phone && "right-3",
        )}
        style={place ? { left: place.x, top: place.y, width: place.phone ? undefined : CARD } : { left: -9999, top: 0, width: CARD }}
      >
        <p className="text-xs font-bold text-muted-foreground tabular-nums">
          {index + 1} of {total} · {title}
        </p>
        <p key={index} className="tour-say text-[15px] leading-snug">
          {line.split(" ").map((w, i) => (
            <span key={i} style={{ ["--i" as string]: i }}>
              {w}{" "}
            </span>
          ))}
        </p>
        <div className="flex gap-0.5">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-500", i <= index ? "bg-foreground" : "bg-muted")} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          {index > 0 && (
            <button type="button" onClick={onBack} aria-label="Back" className="press flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card">
              <ArrowLeft className="size-4" />
            </button>
          )}
          <button type="button" onClick={onNext} className="press inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
            <span className="truncate">{nextTitle ? `Next: ${nextTitle}` : "Start using Pipline"}</span>
            {nextTitle && <ArrowRight className="size-4 shrink-0" />}
          </button>
          {nextTitle && (
            <button type="button" onClick={onSkip} className="press h-10 shrink-0 rounded-full px-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
              Skip
            </button>
          )}
        </div>
      </div>
    </>
  );
}
