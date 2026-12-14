"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useBackCloses } from "@/lib/use-back-closes";
import { useRouter } from "next/navigation";
import { Briefcase, Code2, GraduationCap, Loader2, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import type { Match } from "@/lib/match";
import type { UnstopKind } from "@/lib/unstop";
import type { TrackStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { OppRow } from "./opp-row";
import { OppDetail } from "./opp-detail";
import { listingParam } from "@/lib/more-sources";
import { undoNotForMe } from "@/app/(app)/opportunities/actions";
import { Undo2 } from "lucide-react";
import { NO_FILTERS, OppFilters, applyFilters, filtersOn, type Filters } from "./opp-filters";
import { sourceOf } from "@/lib/more-sources";

type Tab = UnstopKind | "for-you";
// pending: your own search words still being read from Unstop in the background.
export type BoardData = { forYou: Match[]; byKind: Record<UnstopKind, Match[]>; notes: Record<Tab, string>; pending?: string[]; updated?: Record<Tab, string | null>; extra?: Match[]; city?: string | null };

const TABS: { value: Tab; label: string; icon: LucideIcon }[] = [
  { value: "for-you", label: "For you", icon: Sparkles },
  { value: "internships", label: "Internships", icon: GraduationCap },
  { value: "jobs", label: "Jobs", icon: Briefcase },
  { value: "hackathons", label: "Hackathons", icon: Code2 },
  { value: "competitions", label: "Competitions", icon: Trophy },
];

// The list and the open opportunity. Everything is already loaded, so tabs and
// picking an opportunity switch instantly, with no trip to the server.
export function OppBrowser({ data, initialTab, initialId, tracked, joined = {}, signedIn }: { data: BoardData; initialTab: Tab; initialId: string | null; tracked: Record<string, TrackStatus>; joined?: Record<string, string>; signedIn: boolean }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [openId, setOpenId] = useState<string | null>(initialId);
  const [status, setStatus] = useState<Record<string, TrackStatus>>(tracked);
  // Listings you just said "Not for me" to, hidden at once (the server
  // re-ranks the rest on the next load).
  const [hidden, setHidden] = useState<{ ids: Set<string>; last: Match | null }>({ ids: new Set(), last: null });
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const all = useMemo(() => (tab === "for-you" ? data.forYou : data.byKind[tab]).filter((m) => !hidden.ids.has(m.opportunity.id)), [tab, data, hidden]);
  const sites = useMemo(() => [...new Set(all.map((m) => sourceOf(m.opportunity)))], [all]);
  const list = useMemo(() => applyFilters(all, filters, data.city ?? null).slice(0, 30), [all, filters, data.city]);
  // The one you picked: from this list, else any tab, else your saved copy.
  const open = useMemo(() => {
    if (!openId) return null;
    const pool = [list, data.forYou, ...Object.values(data.byKind), data.extra ?? []];
    for (const l of pool) {
      const m = l.find((x) => x.opportunity.id === openId);
      if (m) return m;
    }
    return null;
  }, [openId, list, data]);
  const shown = open ?? list[0] ?? null;

  // Keep the address in step, so a refresh or a shared link opens the same thing.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (tab === "for-you") sp.delete("k");
    else sp.set("k", tab);
    if (openId) sp.set("o", listingParam(openId));
    else sp.delete("o");
    const s = sp.toString();
    window.history.replaceState(null, "", `/opportunities${s ? `?${s}` : ""}`);
  }, [tab, openId]);

  // Each new pick starts the panel at its top.
  const detailRef = useRef<HTMLElement>(null);
  const shownId = shown?.opportunity.id;
  useEffect(() => {
    detailRef.current?.scrollTo({ top: 0 });
  }, [shownId]);

  // Phone: the back gesture closes the open opportunity first.
  useBackCloses(Boolean(open), () => setOpenId(null), "o");

  // Phone: the open opportunity covers the screen; stop the page behind it scrolling.
  useEffect(() => {
    if (!open || window.matchMedia("(min-width: 1024px)").matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      {/* The second row of pills: which kind of listing. */}
      <div role="tablist" aria-label="Kind" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
        {TABS.map((t) => {
          const on = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setTab(t.value);
                setOpenId(null);
              }}
              className={cn(
                // A border (not a ring) so the row's sideways scrolling can't clip it.
                "press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                on ? "border-foreground bg-muted text-foreground" : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              <t.icon className="size-4" />
              {t.label}
              <span className="text-xs font-medium tabular-nums opacity-70">{(t.value === "for-you" ? data.forYou : data.byKind[t.value]).length}</span>
            </button>
          );
        })}
      </div>
      <OppFilters value={filters} onChange={(f) => { setFilters(f); setOpenId(null); }} sites={sites} city={data.city ?? null} />
      {tab === "for-you" && data.pending?.length ? <Tailoring words={data.pending} /> : null}
      {hidden.last && (
        <p role="status" className="pp-rise mb-3 flex items-center gap-3 rounded-xl bg-muted px-4 py-2.5 text-sm">
          <span className="min-w-0 flex-1 truncate">Hidden &ldquo;{hidden.last.opportunity.title}&rdquo;. Ones like it move down.</span>
          <button
            type="button"
            className="press inline-flex shrink-0 items-center gap-1 font-semibold underline underline-offset-4"
            onClick={() => {
              const m = hidden.last!;
              setHidden((h) => ({ ids: new Set([...h.ids].filter((x) => x !== m.opportunity.id)), last: null }));
              void undoNotForMe(m.opportunity.id);
            }}
          >
            <Undo2 className="size-3.5" /> Undo
          </button>
        </p>
      )}
      <p className="mb-3 text-sm text-muted-foreground">
        {data.notes[tab]}
        {data.updated?.[tab] && (
          <span suppressHydrationWarning className="ml-1.5 text-xs text-muted-foreground/80">
            · Updated {ago(data.updated[tab]!)}
          </span>
        )}
      </p>
    <div className="grid gap-6 lg:grid-cols-[minmax(300px,5fr)_minmax(0,7fr)]">
      <div className="min-w-0">

        {list.length === 0 ? (
          <div className="rounded-card border border-border bg-card p-8 text-center">
            {filtersOn(filters) && all.length ? (
              <>
                <p className="font-bold">Nothing matches these filters</p>
                <button type="button" onClick={() => setFilters(NO_FILTERS)} className="press mt-1 text-sm font-semibold underline underline-offset-4">Clear filters</button>
              </>
            ) : (
              <>
                <p className="font-bold">Nothing open here right now</p>
                <p className="mt-1 text-sm text-muted-foreground">Try a broader word, or another tab.</p>
              </>
            )}
          </div>
        ) : (
          <div key={tab} data-tour="opp-list" className="overflow-hidden rounded-card border border-border bg-card">
            {list.map((m, i) => (
              <OppRow key={m.opportunity.id} m={m} index={i} onSelect={() => setOpenId(m.opportunity.id)} selected={shown?.opportunity.id === m.opportunity.id} laptopOnly={!open} saved={!!status[m.opportunity.id]} />
            ))}
          </div>
        )}
      </div>

      {shown && (
        <aside
          ref={detailRef}
          data-tour="opp-detail"
          className={cn(
            "lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:rounded-card lg:border lg:border-border lg:bg-card lg:p-6",
            // lg:sticky again here (8 Dec): "lg:static" used to undo it once you
            // picked a listing, so the panel scrolled away with the list.
            open ? "fixed inset-0 z-50 overflow-y-auto bg-background px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-48 lg:sticky lg:inset-auto lg:top-24 lg:z-auto lg:pb-6" : "hidden",
          )}
        >
          <div key={shown.opportunity.id} className="pp-swap pp-draw-marks">
          <OppDetail
            m={shown}
            status={status[shown.opportunity.id] ?? null}
            joinedId={joined[shown.opportunity.id] ?? null}
            signedIn={signedIn}
            onClose={() => setOpenId(null)}
            onNotForMe={() => {
              setHidden((h) => ({ ids: new Set([...h.ids, shown.opportunity.id]), last: shown }));
              setOpenId(null);
            }}
            onStatus={(s) =>
              setStatus((prev) => {
                const next = { ...prev };
                if (s) next[shown.opportunity.id] = s;
                else delete next[shown.opportunity.id];
                return next;
              })
            }
          />
          </div>
        </aside>
      )}
    </div>
    </>
  );
}

// Shown while your own searches (your top skill, your interests) are still
// being read from Unstop: says why the list isn't fully yours yet, and asks
// the server again (after 4 seconds, then every 15) for up to 2 minutes,
// until they arrive. The reading often started when the resume was saved,
// so the first check usually finds them.
function Tailoring({ words }: { words: string[] }) {
  const router = useRouter();
  const tries = useRef(0);
  const [gaveUp, setGaveUp] = useState(false);
  const key = words.join("|");
  useEffect(() => {
    tries.current = 0;
    let t: ReturnType<typeof setTimeout>;
    const check = () => {
      tries.current += 1;
      if (tries.current > 8) return setGaveUp(true);
      router.refresh();
      t = setTimeout(check, 15_000);
    };
    t = setTimeout(check, 4_000);
    return () => clearTimeout(t);
  }, [key, router]);
  const list = words.map((w) => `“${w}”`).join(", ");
  return (
    <div role="status" aria-live="polite" className="mb-4 flex items-start gap-3 rounded-card border border-border bg-card p-4">
      {gaveUp ? <Sparkles className="mt-0.5 size-5 shrink-0" /> : <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin" />}
      <div className="min-w-0">
        <p className="font-bold">{gaveUp ? "Your own listings are taking longer than usual" : "Tailoring For you to your skills"}</p>
        <p className="text-sm text-muted-foreground">
          {gaveUp
            ? `Unstop hasn't answered for ${list} yet. Come back in a few minutes; until then these are the newest listings, ranked for you.`
            : `We're reading Unstop for ${list}, from your resume and profile. It takes about a minute, and this page updates by itself. Until then these are the newest listings, ranked for your skills.`}
        </p>
      </div>
    </div>
  );
}

// "just now", "25 min ago", "2 h ago", "1 day ago". Listings refresh on their own every 6 hours.
function ago(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 2) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}
