"use client";

import { useState } from "react";
import type { TrackedItem, TrackStatus } from "@/lib/types";
import { TRACK_COLUMNS, trackColumn } from "@/lib/opportunity-format";
import { cn } from "@/lib/utils";
import { TrackCard } from "./track-card";

// Phone view of the Tracker: stage chips with counts and a plain list under
// them, instead of columns you swipe sideways.
export function PhoneStages({ items, readOnly }: { items: TrackedItem[]; readOnly: boolean }) {
  const stages = TRACK_COLUMNS.filter((c) => c.status !== "closed");
  const first = stages.find((c) => items.some((i) => trackColumn(i.status) === c.status))?.status ?? "saved";
  const [stage, setStage] = useState<TrackStatus>(first);
  const shown = items.filter((i) => trackColumn(i.status) === stage);
  return (
    <div>
      <div role="tablist" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {stages.map((c) => {
          const n = items.filter((i) => trackColumn(i.status) === c.status).length;
          const on = c.status === stage;
          return (
            <button
              key={c.status}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => setStage(c.status)}
              className={cn("press flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold", on && "border-primary bg-primary text-primary-foreground")}
            >
              <span className={cn("size-2 rounded-full", c.dot)} />
              {c.title}
              <span className={cn("text-xs", on ? "text-primary-foreground/75" : "text-muted-foreground")}>{n}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-3 text-sm text-muted-foreground">{TRACK_COLUMNS.find((c) => c.status === stage)?.hint}.</p>
      <div key={stage} className="flex flex-col gap-2.5">
        {shown.length === 0 && <p className="settle py-10 text-center text-sm text-muted-foreground">Nothing here yet.</p>}
        {shown.map((item, i) => (
          <TrackCard key={item.id} item={item} index={i} readOnly={readOnly} />
        ))}
      </div>
    </div>
  );
}
