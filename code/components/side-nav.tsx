"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// The menu for the parts of one screen (Clients: Needs you, Replied...;
// Opportunities: For you, Internships...; Profile: Profile, Resume,
// Settings). Laptop: bare text links down the left, with a thin line beside
// them; the open one is bold and its part of the line is dark. No boxes, no
// heading, so it reads as a menu, not another section. Phone: a row of tabs
// you can scroll sideways. Items are links (they change the address) or
// buttons (they switch in the browser, instantly). On laptops a short dark
// marker slides along the line to the open item, and labels nudge right
// when you point at them (from rh.design's menus; our own code).
export type SideItem = { key: string; label: string; icon: LucideIcon; count?: number; href?: string };

export function SideNav({ label, items, active, onPick }: { label: string; items: SideItem[]; active: string; onPick?: (key: string) => void }) {
  const at = items.findIndex((it) => it.key === active);
  return (
    <nav aria-label={label} className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <ul className="relative -mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-0 lg:border-b-0 lg:border-l lg:px-0">
        {at >= 0 && <li aria-hidden className="pp-nav-mark" style={{ "--at": at } as React.CSSProperties} />}
        {items.map((it) => {
          const on = it.key === active;
          const cls = cn(
            "flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[15px] font-medium text-muted-foreground transition-colors hover:text-foreground",
            // phone: underline tabs
            "-mb-px border-b-2 border-transparent px-3 py-2.5",
            // laptop: bare links on the thin line
            "lg:mb-0 lg:-ml-px lg:h-9 lg:w-full lg:border-b-0 lg:border-l-2 lg:border-l-transparent lg:px-4 lg:py-0",
            on && "border-foreground font-semibold text-foreground",
          );
          const inner = (
            <>
              <span className="transition-transform duration-300 lg:flex-1 lg:text-left lg:group-hover/item:translate-x-1">{it.label}</span>
              {it.count !== undefined && <span className="text-xs font-medium tabular-nums text-muted-foreground">{it.count}</span>}
            </>
          );
          return (
            <li key={it.key} className="group/item shrink-0 lg:w-full">
              {it.href ? (
                <Link href={it.href} prefetch transitionTypes={["tab"]} aria-current={on ? "page" : undefined} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button type="button" aria-current={on ? "true" : undefined} onClick={() => onPick?.(it.key)} className={cls}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Side menu on the left, the screen's content on the right.
export function WithSideNav({ nav, children }: { nav: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[160px_minmax(0,1fr)] lg:gap-8">
      {nav}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
