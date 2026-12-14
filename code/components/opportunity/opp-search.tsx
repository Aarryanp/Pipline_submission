"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search } from "lucide-react";

// The Opportunities search box. It fills in the word you searched from the
// address bar, so the page around it can show straight away.
export function OppSearch() {
  const q = useSearchParams().get("q") ?? "";
  return <SearchBox key={q} q={q} />;
}

// A new word means reading the job sites live, which takes a while (8 Dec,
// his ask): a progress bar walks through the sites while the old list dims.
// Still a real form, so it works before the page's script has loaded.
const STEPS = ["Reading Unstop", "Reading Internshala", "Reading Wellfound", "Reading Devfolio", "Reading NCS", "Ranking for your skills"];
const GUESS_MS = 18_000; // a typical fresh search; the bar slows near the end and never claims 100

export function SearchBox({ q = "" }: { q?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [word, setWord] = useState("");
  return (
    <div className="relative w-full min-w-0">
      <form
        action="/opportunities"
        role="search"
        className="flex w-full min-w-0 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          const sp = new URLSearchParams(window.location.search);
          sp.delete("o");
          if (v) sp.set("q", v);
          else sp.delete("q");
          setWord(v);
          start(() => router.push(`/opportunities${sp.toString() ? `?${sp}` : ""}`));
        }}
      >
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-background px-4 focus-within:border-foreground/40">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input name="q" enterKeyHint="search" defaultValue={q} placeholder="A skill or role, like React" aria-label="Search opportunities" className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
        </label>
        <button disabled={pending} className="press flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-80">
          {pending && <Loader2 className="size-4 animate-spin" />}
          {pending ? "Searching" : "Search"}
        </button>
      </form>
      {pending && <SearchProgress word={word} />}
    </div>
  );
}

function SearchProgress({ word }: { word: string }) {
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(started);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 400);
    // Dim and shimmer the list underneath while it's being replaced.
    document.documentElement.dataset.oppSearching = "";
    return () => {
      clearInterval(t);
      delete document.documentElement.dataset.oppSearching;
    };
  }, []);
  const t = (now - started) / GUESS_MS;
  const percent = Math.min(95, Math.round(100 * (1 - Math.exp(-2.2 * t))));
  const step = STEPS[Math.min(STEPS.length - 1, Math.floor((percent / 95) * STEPS.length))];
  return (
    <div role="status" className="settle absolute inset-x-0 top-full z-20 mt-2 rounded-2xl border border-border bg-card p-3 shadow-lg">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="min-w-0 truncate font-semibold">{step}{word ? ` for “${word}”` : ""}…</span>
        <span className="shrink-0 font-bold tabular-nums">{percent}%</span>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="run-bar h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${Math.max(4, percent)}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">New words are read live from the sites, so this can take up to half a minute. Words searched before load at once.</p>
    </div>
  );
}
