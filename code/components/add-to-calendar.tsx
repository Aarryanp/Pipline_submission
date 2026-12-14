"use client";

import { CalendarPlus } from "lucide-react";
import { icsFile, googleLink, type CalEvent } from "@/lib/ics";
import { cn } from "@/lib/utils";

// "Add to calendar" (7 Dec). The file is made in the browser (no server, no
// account): Apple Calendar and Outlook open it; on Android or a laptop the
// Google link adds it straight to Google Calendar.
export function AddToCalendar({ events, name, className, compact }: { events: CalEvent[]; name: string; className?: string; compact?: boolean }) {
  const usable = events.filter((e) => e.date);
  if (!usable.length) return null;
  const download = () => {
    const url = URL.createObjectURL(new Blob([icsFile(usable)], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^\w-]+/g, "-").slice(0, 40) || "pipline"}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const google = usable.length === 1 ? googleLink(usable[0]) : null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", className)}>
      <button type="button" onClick={download} className="press inline-flex items-center gap-1.5 font-semibold text-foreground underline-offset-4 hover:underline">
        <CalendarPlus className="size-4" /> {compact ? "Calendar" : usable.length > 1 ? `Add ${usable.length} dates to calendar` : "Add to calendar"}
      </button>
      {google && !compact && (
        <a href={google} target="_blank" rel="noopener noreferrer" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Google Calendar
        </a>
      )}
    </span>
  );
}
