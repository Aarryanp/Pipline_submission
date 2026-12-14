"use client";

import { useState } from "react";
import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import { SOURCE_LABEL, type SourceName } from "@/lib/more-sources";
import { countOn, NO_FILTERS, stateOf, type Filters } from "@/lib/opp-filter-rules";
import { cn } from "@/lib/utils";

// Filters on Opportunities, all behind one Filters button (8 Dec, his ask).
// The rules live in lib/opp-filter-rules.ts. They only hide listings; the rest
// keep their match % order.
export { NO_FILTERS, applyFilters, filtersOn, type Filters } from "@/lib/opp-filter-rules";

const PRESETS = [10, 50, 100, 200, 500, 1000];

const chip = (on: boolean) =>
  cn(
    "press inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-[13px] font-semibold transition-colors",
    on ? "border-foreground bg-muted text-foreground" : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
  );

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-4">
      <span className="w-32 shrink-0 pt-2 text-xs font-bold text-muted-foreground">{label}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">{children}</div>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

// One control for "how many applied": pick a number from the list, or choose
// "Type a number" and the list turns into a box you type in.
function AppliedPicker({ value, onChange }: { value: number | null; onChange: (n: number | null) => void }) {
  const [typing, setTyping] = useState(value !== null && !PRESETS.includes(value));
  if (typing) {
    return (
      <label className="flex h-8 items-center gap-1.5 rounded-full border border-foreground bg-muted pl-3 pr-1 text-[13px] font-semibold text-muted-foreground">
        Up to
        <input
          type="number"
          inputMode="numeric"
          min={0}
          autoFocus
          placeholder="300"
          aria-label="Most people applied"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))))}
          className="h-7 w-16 bg-transparent px-1 text-foreground outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        people
        <button
          type="button"
          aria-label="Back to the list"
          onClick={() => {
            setTyping(false);
            if (value !== null && !PRESETS.includes(value)) onChange(null);
          }}
          className="press flex size-6 items-center justify-center rounded-full hover:bg-background"
        >
          <X className="size-3.5" />
        </button>
      </label>
    );
  }
  return (
    <select
      aria-label="How many applied"
      value={value === null ? "" : String(value)}
      onChange={(e) => {
        if (e.target.value === "type") {
          setTyping(true);
          onChange(null);
        } else onChange(e.target.value === "" ? null : Number(e.target.value));
      }}
      className={cn("h-8 rounded-full border px-3 text-[13px] font-semibold", value === null ? "border-border bg-card text-muted-foreground" : "border-foreground bg-muted text-foreground")}
    >
      <option value="">Any number</option>
      {PRESETS.map((p) => (
        <option key={p} value={p}>Up to {p.toLocaleString("en-IN")} people</option>
      ))}
      <option value="type">Type a number…</option>
    </select>
  );
}

export function OppFilters({ value, onChange, sites, city }: { value: Filters; onChange: (f: Filters) => void; sites: SourceName[]; city: string | null }) {
  const [open, setOpen] = useState(false);
  // After Clear (here or under the list), the applied box goes back to the list.
  const [seen, setSeen] = useState(value);
  const [clears, setClears] = useState(0);
  if (seen !== value) {
    setSeen(value);
    if (value === NO_FILTERS) setClears((c) => c + 1);
  }
  const set = (p: Partial<Filters>) => onChange({ ...value, ...p });
  const n = countOn(value);
  const town = city?.split(",")[0].replace(/\s*\(.*\)\s*/, "").trim() || null;
  const state = city ? stateOf(city) : null;

  return (
    <div className="mb-3">
      <div className="flex items-center gap-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen((x) => !x)} className={chip(open || n > 0)}>
          <SlidersHorizontal className="mr-1.5 size-3.5" /> Filters
          {n > 0 && <span className="ml-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-[11px] font-bold text-background tabular-nums">{n}</span>}
        </button>
        {n > 0 && (
          <button type="button" onClick={() => onChange(NO_FILTERS)} className="press inline-flex h-8 items-center gap-1 px-1 text-[13px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground">
            <X className="size-3.5" /> Clear
          </button>
        )}
      </div>

      {open && (
        <div className="pp-rise mt-2 flex flex-col gap-3 rounded-card border border-border bg-card p-4">
          <Row label="How it runs" hint={value.where && value.where !== "hybrid" ? "Hybrid ones show here too, since you can do them either way." : undefined}>
            {([["", "Any"], ["online", "Online"], ["in person", "In person"], ["hybrid", "Hybrid"]] as const).map(([v, l]) => (
              <button key={l} type="button" aria-pressed={value.where === v} onClick={() => set({ where: v })} className={chip(value.where === v)}>{l}</button>
            ))}
          </Row>
          <Row label="Place" hint={value.near ? "Only ones that name a place. Online-only ones are left out." : undefined}>
            {town ? (
              <>
                <button type="button" aria-pressed={!value.near} onClick={() => set({ near: "" })} className={chip(!value.near)}>Anywhere</button>
                <button type="button" aria-pressed={value.near === "city"} onClick={() => set({ near: "city" })} className={chip(value.near === "city")}>In {town}</button>
                {state && state !== town && (
                  <button type="button" aria-pressed={value.near === "state"} onClick={() => set({ near: "state" })} className={chip(value.near === "state")}>In {state}</button>
                )}
                <button type="button" aria-pressed={value.near === "outside"} onClick={() => set({ near: "outside" })} className={chip(value.near === "outside")}>Outside {town}</button>
              </>
            ) : (
              <Link href="/profile" className="pt-1.5 text-[13px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground">Add your city in Profile to filter by place</Link>
            )}
          </Row>
          <Row label="How many applied" hint={value.maxApplied !== null ? "Ones that don't say how many applied are hidden." : undefined}>
            <AppliedPicker key={clears} value={value.maxApplied} onChange={(maxApplied) => set({ maxApplied })} />
          </Row>
          <Row label="Must be">
            <button type="button" aria-pressed={value.paid} onClick={() => set({ paid: !value.paid })} className={chip(value.paid)}>Paid or prizes</button>
            <button type="button" aria-pressed={value.soon} onClick={() => set({ soon: !value.soon })} className={chip(value.soon)}>Closes this week</button>
            <button type="button" aria-pressed={value.students} onClick={() => set({ students: !value.students })} className={chip(value.students)}>Open to college students</button>
          </Row>
          {sites.length > 1 && (
            <Row label="Site">
              <button type="button" aria-pressed={!value.site} onClick={() => set({ site: "" })} className={chip(!value.site)}>All</button>
              {sites.map((s) => (
                <button key={s} type="button" aria-pressed={value.site === s} onClick={() => set({ site: s })} className={chip(value.site === s)}>{SOURCE_LABEL[s]}</button>
              ))}
            </Row>
          )}
          <div className="flex justify-end">
            <button type="button" onClick={() => setOpen(false)} className="press h-9 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground">Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
