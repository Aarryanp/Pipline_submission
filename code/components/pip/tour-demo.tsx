"use client";

import { useEffect, useState } from "react";
import { Briefcase, GraduationCap, Home } from "lucide-react";
import { TOUR_SHOTS } from "@/lib/tour-shots";
import { cn } from "@/lib/utils";
import { uncoverTour } from "@/lib/tour-cover";
import { PipFigure } from "./pip-figure";

// The tour's screens (6 Dec, Aarryan: "everything should be offline, it's all
// demo", and then "they should be the real screens"). These are pictures of
// the real screens with example data (public/tour, made by
// scripts/tour-shots.js), so they look exactly like the app, need nothing to
// load, and the yellow box always lands on its part. The real screen waits
// underneath and shows when the tour ends.
export type DemoScreen = "home" | "opportunities" | "joined" | "clients" | "email" | "resume";
const SCREENS: DemoScreen[] = ["home", "opportunities", "joined", "clients", "email", "resume"];
// The name shown for a moment when the tour moves to another screen.
const NAMES: Record<DemoScreen, string> = { home: "Home", opportunities: "Opportunities", joined: "Opportunities · Joined", clients: "Clients", email: "Clients · One business", resume: "Profile · Resume" };

const TABS = [
  { key: "home", label: "Home", icon: Home },
  { key: "opportunities", label: "Opportunities", icon: GraduationCap },
  { key: "clients", label: "Clients", icon: Briefcase },
] as const;

type Size = "phone" | "desk";
const sizeFor = (vw: number): Size => (vw < 1024 ? "phone" : "desk");
const themeNow = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const shotUrl = (screen: DemoScreen, size: Size, theme: string) => `/tour/${screen}-${size}-${theme}.webp`;

// Fetch the pictures for this screen size and theme ahead (while Pip says hi).
// Calls onEach as each picture arrives (or fails), so Pip's loading bar can
// fill as they come in.
export function preloadTourShots(onEach?: () => void) {
  const size = sizeFor(window.innerWidth);
  const theme = themeNow();
  for (const s of SCREENS) {
    const img = new Image();
    img.onload = img.onerror = () => onEach?.();
    img.src = shotUrl(s, size, theme);
  }
}
export const TOUR_SHOT_COUNT = SCREENS.length;

export function TourDemo({ screen, part, leaving }: { screen: DemoScreen; part?: string; leaving?: boolean }) {
  const [view, setView] = useState(() => ({ vw: window.innerWidth, vh: window.innerHeight }));
  const [theme] = useState(themeNow);
  // Started from setup: the black screen melts into the first picture.
  useEffect(() => uncoverTour(), []);
  useEffect(() => {
    const on = () => setView({ vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const size = sizeFor(view.vw);
  const phone = size === "phone";
  const base = phone ? 390 : 1440;
  const scale = phone ? view.vw / base : Math.min(view.vw, base) / base;
  const left = Math.max(0, (view.vw - base * scale) / 2);
  const tabIndex = screen === "home" ? 0 : screen === "opportunities" || screen === "joined" ? 1 : screen === "resume" ? -1 : 2;

  // How far each picture is moved up so the lit part is in view: near the
  // top on phones (the card sits at the bottom), centred on laptops.
  function shift(s: DemoScreen) {
    const shot = TOUR_SHOTS[`${s}-${size}`];
    const p = s === screen && part ? shot.parts[part] : null;
    if (!p || !p.w) return 0;
    const top = p.y * scale;
    const h = p.h * scale;
    const want = phone ? top - 76 : h < view.vh - 260 ? top - (view.vh - h) / 2 + 40 : top - 90;
    return Math.max(0, Math.min(want, shot.h * scale - view.vh * 0.6));
  }

  return (
    <div aria-hidden className={cn("tour-demo fixed inset-0 z-[41] overflow-hidden bg-background", leaving && "out")}>
      {SCREENS.map((s) => {
        const shot = TOUR_SHOTS[`${s}-${size}`];
        return (
          <div
            key={s}
            className="tour-shot absolute top-0"
            style={{ left, width: shot.w * scale, height: shot.h * scale, opacity: s === screen ? 1 : 0, transform: `translateY(${-shift(s)}px)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a plain picture, already the right size */}
            <img src={shotUrl(s, size, theme)} alt="" draggable={false} className="block h-full w-full select-none" />
            {Object.entries(shot.parts).map(([k, p]) =>
              p && p.w ? (
                <span
                  key={k}
                  data-shot={`${s}-${k}`}
                  className="pointer-events-none absolute"
                  style={{ left: p.x * scale, top: p.y * scale, width: p.w * scale, height: p.h * scale, borderRadius: p.r * scale }}
                />
              ) : null,
            )}
          </div>
        );
      })}

      {/* Moving to another screen: its name shows for a moment. */}
      <div key={screen} className="tour-screen-name pointer-events-none fixed inset-x-0 top-[22%] z-[1] flex justify-center">
        <span className="rounded-full bg-foreground px-5 py-2.5 text-[15px] font-bold text-background shadow-lg">{NAMES[screen]}</span>
      </div>

      {/* Phones: the bottom menu, as in the app. */}
      <nav data-demo="nav" className="fixed inset-x-14 bottom-[calc(env(safe-area-inset-bottom)+10px)] mx-auto max-w-[300px] lg:hidden">
        <div className="relative grid grid-cols-3 rounded-full border border-border bg-popover p-1.5 shadow-card">
          <span
            className="absolute top-1.5 bottom-1.5 left-1.5 rounded-full bg-primary transition-[translate] duration-[380ms] ease-[cubic-bezier(0.3,1.3,0.5,1)]"
            style={{ width: "calc((100% - 12px) / 3)", translate: `${Math.max(tabIndex, 0) * 100}% 0`, opacity: tabIndex < 0 ? 0 : 1 }}
          />
          {TABS.map(({ key, label, icon: Icon }, i) => (
            <span key={key} className={cn("relative flex min-w-0 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10.5px] font-semibold tracking-[-0.02em] whitespace-nowrap text-muted-foreground transition-colors duration-300", i === tabIndex && "text-primary-foreground")}>
              <Icon className="size-[21px]" strokeWidth={i === tabIndex ? 2.2 : 1.8} />
              {label}
            </span>
          ))}
        </div>
      </nav>

      {/* Pip in its corner, where the real one sits. */}
      <span className="fixed right-1.5 bottom-[calc(env(safe-area-inset-bottom)+6px)] p-1 lg:right-6 lg:bottom-6">
        <span data-demo="pip" className="block origin-bottom-right rounded-full max-lg:scale-[0.72]">
          <PipFigure mood="happy" size={60} />
        </span>
      </span>
    </div>
  );
}
