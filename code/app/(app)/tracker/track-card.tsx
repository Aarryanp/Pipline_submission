"use client";

import { AddToCalendar } from "@/components/add-to-calendar";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowUpRight, Clock, Trash2 } from "lucide-react";
import type { TrackedItem, TrackStatus } from "@/lib/types";
import { KIND_LABEL, TRACK_COLUMNS, daysLeft, deadlineText, trackColumn } from "@/lib/opportunity-format";
import { setTrackStatus, untrack } from "@/app/(app)/opportunities/actions";
import { OrgLogo } from "@/components/opportunity/org-logo";
import { cn } from "@/lib/utils";
import { listingParam } from "@/lib/more-sources";

// The button that moves a card one step along. Selected and Closed are the end.
const NEXT: Partial<Record<TrackStatus, { status: TrackStatus; label: string }>> = {
  saved: { status: "applied", label: "I applied" },
  applied: { status: "offer", label: "I got selected" },
  interview: { status: "offer", label: "I got selected" },
};

// One saved opportunity on the Tracker board. Its buttons move it along.
export function TrackCard({ item, index, readOnly }: { item: TrackedItem; index: number; readOnly: boolean }) {
  const o = item.data;
  const [status, setStatus] = useState(item.status);
  const [pending, start] = useTransition();
  const left = daysLeft(o.deadline);
  const next = NEXT[status];
  // Remove (8 Dec): the card hides at once and is deleted after 5 seconds,
  // so Undo can bring it back. Leaving the page still deletes it.
  const [removed, setRemoved] = useState<"no" | "waiting" | "gone">("no");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = item.ref;
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        void untrack(ref);
      }
    },
    [ref],
  );
  const remove = () => {
    setRemoved("waiting");
    timer.current = setTimeout(() => {
      timer.current = null;
      setRemoved("gone");
      untrack(ref).then((r) => { if (!r.ok) setRemoved("no"); });
    }, 5000);
  };
  const undo = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setRemoved("no");
  };
  if (removed === "gone") return null;
  if (removed === "waiting")
    return (
      <div role="status" className="flex items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
        <span className="min-w-0 flex-1 truncate">Removed {o.title}{item.joined ? " and its checklist" : ""}</span>
        <button type="button" onClick={undo} className="press h-8 rounded-full border border-border px-3 font-bold text-foreground">
          Undo
        </button>
      </div>
    );
  const move = (next: TrackStatus) =>
    start(async () => {
      const before = status;
      setStatus(next);
      const r = await setTrackStatus(item.id, next);
      if (!r.ok) setStatus(before);
    });

  return (
    <div style={{ "--i": index } as React.CSSProperties} className={cn("pp-deal rounded-xl bg-card p-3 shadow-card", pending && "opacity-70")}>
      <Link href={`/opportunities?o=${listingParam(item.ref)}`} className="flex items-start gap-2.5">
        <OrgLogo src={o.logo} name={o.org} className="size-9 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-bold leading-snug">{o.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{o.org}</span>
        </span>
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-muted-foreground">
        <span className="rounded-full bg-primary-soft px-1.5 py-px font-bold text-primary">{KIND_LABEL[o.kind]}</span>
        {deadlineText(o.deadline) && status === "saved" && (
          <span className={cn("flex items-center gap-1", left !== null && left <= 3 && "text-destructive")}>
            <Clock className="size-3" /> {deadlineText(o.deadline)}
          </span>
        )}
        {o.deadline && status === "saved" && (left ?? -1) >= 0 && (
          <AddToCalendar compact className="text-xs" name={o.title} events={[{ uid: `deadline-${item.ref}`, title: `Apply: ${o.title} (${o.org})`, date: o.deadline, url: o.url }]} />
        )}
      </div>
      {/* Buttons instead of a menu: the next step, or "Not going ahead". */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {next ? (
          <button type="button" disabled={readOnly || pending} onClick={() => move(next.status)} className="press h-8 rounded-full bg-primary px-3 text-xs font-bold text-primary-foreground disabled:opacity-50">
            {next.label}
          </button>
        ) : (
          <span className="flex h-8 items-center gap-1.5 px-1 text-xs font-bold">
            <span className={cn("size-2 rounded-full", TRACK_COLUMNS.find((c) => c.status === trackColumn(status))?.dot)} />
            {TRACK_COLUMNS.find((c) => c.status === trackColumn(status))?.title}
          </span>
        )}
        {status === "closed" ? (
          <button type="button" disabled={readOnly || pending} onClick={() => move("saved")} className="press h-8 rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50">
            Reopen
          </button>
        ) : (
          <button type="button" disabled={readOnly || pending} onClick={() => move("closed")} className="press h-8 rounded-full px-2 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50">
            Not going ahead
          </button>
        )}
        <button type="button" disabled={readOnly || pending} onClick={remove} aria-label="Remove from my list" title="Remove" className="press ml-auto flex size-8 items-center justify-center rounded-full text-muted-foreground hover:text-destructive disabled:opacity-50">
          <Trash2 className="size-3.5" />
        </button>
        <a href={o.url} target="_blank" rel="noopener noreferrer" aria-label="Open the listing" className="press flex size-8 items-center justify-center rounded-full border border-input">
          <ArrowUpRight className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
