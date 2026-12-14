"use client";

import { useState } from "react";
import Link from "next/link";
import type { LeadCard, Stage } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { Marked } from "@/components/mark";
import { cn } from "@/lib/utils";
import { STAGE_STATUS as STATUS } from "@/lib/stage-status";
import { ArrowLeft, Inbox, List, Reply, Send, type LucideIcon } from "lucide-react";
import { SideNav, WithSideNav } from "@/components/side-nav";
import { useBackCloses } from "@/lib/use-back-closes";

// The Clients inbox, switched in the browser. The server sends every
// business and every pitch at once, so the filters (Needs you, Replied, Sent,
// All) and picking a business change the screen instantly, with no trip to
// the server. The address bar still updates, so a refresh keeps your place.
// Motion (ideas from Aarryan's reference sites, our own code): when the
// filter changes, the rows wipe in from the left one after another; picking
// a business swaps the right side with a soft blur; and its measured numbers
// get the yellow highlighter drawn across them, like a pen.
type Filter = { key: string; label: string; icon: LucideIcon; stages: Stage[] };
const FILTERS: Filter[] = [
  { key: "needs", label: "Needs you", icon: Inbox, stages: ["needs_approval"] },
  { key: "replied", label: "Replied", icon: Reply, stages: ["replied"] },
  { key: "sent", label: "Sent", icon: Send, stages: ["sent", "opened"] },
  { key: "all", label: "All", icon: List, stages: ["needs_approval", "replied", "opened", "sent", "audited", "found", "skipped"] },
];
const ORDER: Stage[] = ["needs_approval", "replied", "opened", "sent", "audited", "found", "skipped"];

export function ClientsInbox({
  leads,
  panes,
  initialShow,
  initialId,
}: {
  leads: LeadCard[];
  panes: Record<string, React.ReactNode>;
  initialShow?: string;
  initialId?: string;
}) {
  // "Needs you" also holds sent businesses with a follow-up to approve.
  const inFilter = (f: Filter, l: LeadCard) => f.stages.includes(l.stage) || (f.key === "needs" && Boolean(l.followUpDue));
  const count = (f: Filter) => leads.filter((l) => inFilter(f, l)).length;
  const startFilter = FILTERS.find((f) => f.key === initialShow) ?? (count(FILTERS[0]) > 0 ? FILTERS[0] : FILTERS[3]);
  const [filter, setFilter] = useState(startFilter);
  const [pickedId, setPickedId] = useState<string | undefined>(initialId);

  const rows = leads.filter((l) => inFilter(filter, l)).sort((a, b) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage) || (b.weakness ?? 0) - (a.weakness ?? 0));
  const picked = rows.find((l) => l.key === pickedId) ?? rows[0] ?? null;

  const remember = (show: string, id?: string) => {
    try {
      window.history.replaceState(null, "", `/pipeline?show=${show}${id ? `&id=${encodeURIComponent(id)}` : ""}`);
    } catch {}
  };
  const pickFilter = (f: Filter) => {
    setFilter(f);
    setPickedId(undefined);
    remember(f.key);
  };
  // Phones show one thing at a time: the list, or the business you tapped
  // (with a back link to the list). Laptops keep both side by side.
  const toTop = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      const top = document.getElementById("clients-inbox")?.getBoundingClientRect().top ?? 0;
      if (top < 0) window.scrollBy({ top: top - 80 });
    }
  };
  const pickLead = (id: string) => {
    setPickedId(id);
    remember(filter.key, id);
    requestAnimationFrame(toTop);
  };
  const backToList = () => {
    setPickedId(undefined);
    remember(filter.key);
    requestAnimationFrame(toTop);
  };
  const phoneOpen = Boolean(pickedId && picked);
  // Phones: the back gesture closes the open business first.
  useBackCloses(phoneOpen, () => {
    setPickedId(undefined);
    remember(filter.key);
  }, "id");

  return (
    <WithSideNav
      nav={
        <SideNav
          label="Show"
          items={FILTERS.map((f) => ({ key: f.key, label: f.label, icon: f.icon, count: count(f) }))}
          active={filter.key}
          onPick={(k) => pickFilter(FILTERS.find((f) => f.key === k) ?? FILTERS[3])}
        />
      }
    >
    <div id="clients-inbox" className="settle grid scroll-mt-20 overflow-clip rounded-card border border-border bg-card lg:min-h-[640px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
      <div className={cn("min-w-0 border-border lg:border-r", phoneOpen && "max-lg:hidden")}>
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">
            {filter.key === "needs" ? "Nothing needs you right now." : "No businesses here yet."}{" "}
            <Link href="/search" className="font-semibold text-foreground underline underline-offset-4">
              Find businesses
            </Link>
          </p>
        ) : (
          <ul key={filter.key} className="pp-wipe-list lg:sticky lg:top-16 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto">
            {rows.map((card, i) => (
              <Row key={card.key} index={i} card={card} on={card.key === picked?.key} laptopOnly={!pickedId} onPick={() => pickLead(card.key)} />
            ))}
          </ul>
        )}
      </div>
      <div id="client-pane" className={cn("min-w-0", !phoneOpen && "max-lg:hidden")}>
        {phoneOpen && (
          <button type="button" onClick={backToList} className="press flex w-full items-center gap-2 border-b border-border px-4 py-3 text-left text-sm font-semibold lg:hidden">
            <ArrowLeft className="size-4" /> {filter.label} <span className="text-muted-foreground">{rows.length}</span>
          </button>
        )}
        {picked ? (
          <div key={picked.key} className="pp-swap pp-draw-marks">
            {panes[picked.key]}
          </div>
        ) : (
          <p className="p-6 text-sm text-muted-foreground">Pick a business on the left.</p>
        )}
      </div>
    </div>
    </WithSideNav>
  );
}

function Row({ card, on, laptopOnly, onPick, index }: { card: LeadCard; on: boolean; laptopOnly: boolean; onPick: () => void; index: number }) {
  const status = STATUS[card.stage];
  const draft = card.stage === "needs_approval" || Boolean(card.followUpDue);
  const line = card.followUpDue ? "Follow-up ready · no reply yet" : draft ? card.topProblem : [status.text, card.topProblem ?? card.skipReason].filter(Boolean).join(" · ");
  return (
    <li style={{ "--i": Math.min(index, 10) } as React.CSSProperties} className="border-t border-border first:border-t-0">
      <button
        type="button"
        onClick={onPick}
        aria-current={on ? "true" : undefined}
        className={cn(
          "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
          // Laptops always show the open business beside the list. On phones
          // nothing is open until you tap, so the first row isn't marked.
          on && (laptopOnly ? "lg:bg-muted lg:shadow-[inset_3px_0_0_var(--primary)] lg:hover:bg-muted" : "bg-muted shadow-[inset_3px_0_0_var(--primary)] hover:bg-muted"),
        )}
      >
        <Avatar name={card.companyName} className="size-9 text-sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{card.companyName}</span>
          <span className={cn("block truncate text-[13px]", !draft && "text-muted-foreground")}>{line && <Marked text={line} plain={card.sector === "Startups"} />}</span>
        </span>
        <span className={cn("size-2 shrink-0 rounded-full", status.dot)} title={status.text} />
      </button>
    </li>
  );
}
