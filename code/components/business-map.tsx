"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Mail, MessageCircle, Phone } from "lucide-react";
import type { LeadCard } from "@/lib/types";
import type { Pin } from "@/lib/maps-pins";
import { ClientsMap } from "@/components/clients-map";
import { Marked } from "@/components/mark";
import { STAGE_STATUS as STATUS } from "@/lib/stage-status";
import { whatsappLink } from "@/lib/maps-parse";
import { cn } from "@/lib/utils";

// The Map screen: the map fills the screen, and a row of cards at the bottom
// slides between the businesses. The card in the middle is the picked one:
// the map glides to its pin, and tapping a pin slides its card into the
// middle. Each card shows the email (the "letter") for that business, or how
// to reach them when there's no email.

export type MapCard = { lead: LeadCard; subject: string | null; body: string | null; to: string | null; phone: string | null };

export function BusinessMap({ cards, pins, mapsKey, sample, initialId }: { cards: MapCard[]; pins: Record<string, Pin>; mapsKey?: string; sample: boolean; initialId?: string }) {
  // Businesses with a spot on the map first, so sliding follows the pins.
  const list = [...cards].sort((a, b) => Number(!pins[a.lead.key]) - Number(!pins[b.lead.key]));
  const [picked, setPicked] = useState<string | undefined>(initialId && list.some((c) => c.lead.key === initialId) ? initialId : list[0]?.lead.key);
  const rail = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<string, HTMLElement>());
  const settling = useRef(false);

  // Slide a card into the middle (after a pin tap, or the arrows).
  const bringIn = (key: string, smooth = true) => {
    const el = cardRefs.current.get(key);
    const r = rail.current;
    if (!el || !r) return;
    settling.current = true;
    r.scrollTo({ left: el.offsetLeft - (r.clientWidth - el.clientWidth) / 2, behavior: smooth ? "smooth" : "auto" });
    window.setTimeout(() => (settling.current = false), 450);
  };

  useEffect(() => {
    if (picked) bringIn(picked, false);
    // Only once, for a link that opens on one business.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sliding by hand: the card nearest the middle becomes the picked one.
  const frame = useRef(0);
  const onScroll = () => {
    if (settling.current) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const r = rail.current;
      if (!r) return;
      const mid = r.scrollLeft + r.clientWidth / 2;
      let best: string | undefined;
      let gap = Infinity;
      for (const [key, el] of cardRefs.current) {
        const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - mid);
        if (d < gap) {
          gap = d;
          best = key;
        }
      }
      if (best && best !== picked) setPicked(best);
    });
  };

  const step = (dir: 1 | -1) => {
    const i = list.findIndex((c) => c.lead.key === picked);
    const next = list[Math.min(list.length - 1, Math.max(0, i + dir))];
    if (next) {
      setPicked(next.lead.key);
      bringIn(next.lead.key);
    }
  };

  const onMap = list.filter((c) => pins[c.lead.key]).length;

  return (
    <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+3rem)] bottom-0 z-20 lg:top-16">
      <ClientsMap
        leads={list.map((c) => c.lead)}
        pins={pins}
        pickedKey={picked}
        mapsKey={mapsKey}
        hideCount
        fitPadding={{ top: 70, bottom: 260, left: 40, right: 70 }}
        className="absolute inset-0"
        onPick={(key) => {
          setPicked(key);
          bringIn(key);
        }}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-2 p-3 lg:p-4">
        <Link href="/pipeline" transitionTypes={["nav-back"]} className="press pointer-events-auto flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3.5 py-2 text-sm font-semibold shadow-md backdrop-blur">
          <ArrowLeft className="size-4" /> Clients
        </Link>
        <p className="pointer-events-auto rounded-full border border-border bg-card/95 px-3.5 py-2 text-sm font-semibold text-muted-foreground shadow-md backdrop-blur">
          {sample ? "Example · " : ""}
          {onMap} of {list.length} on the map
        </p>
      </div>

      {list.length > 0 && (
        <div className="absolute inset-x-0 bottom-0 pb-[calc(env(safe-area-inset-bottom)+92px)] lg:pb-6">
          <div className="relative mx-auto max-w-[1280px]">
            <button type="button" aria-label="Previous business" onClick={() => step(-1)} className="press absolute top-1/2 left-4 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md lg:flex">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" aria-label="Next business" onClick={() => step(1)} className="press absolute top-1/2 right-4 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md lg:flex">
              <ChevronRight className="size-5" />
            </button>
            <div
              ref={rail}
              onScroll={onScroll}
              className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-[7vw] pb-1 [scrollbar-width:none] lg:px-[calc(50%-200px)] [&::-webkit-scrollbar]:hidden"
            >
              {list.map((c) => (
                <Card
                  key={c.lead.key}
                  card={c}
                  on={c.lead.key === picked}
                  noSpot={!pins[c.lead.key]}
                  refFn={(el) => {
                    if (el) cardRefs.current.set(c.lead.key, el);
                    else cardRefs.current.delete(c.lead.key);
                  }}
                  onTap={() => {
                    setPicked(c.lead.key);
                    bringIn(c.lead.key);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ card, on, noSpot, refFn, onTap }: { card: MapCard; on: boolean; noSpot: boolean; refFn: (el: HTMLElement | null) => void; onTap: () => void }) {
  const { lead, subject, body, to, phone } = card;
  const status = STATUS[lead.stage];
  const wa = whatsappLink(phone);
  return (
    <article
      ref={refFn}
      onClick={onTap}
      className={cn(
        "w-[86vw] max-w-[400px] shrink-0 cursor-pointer snap-center rounded-card border border-border bg-card/97 p-4 shadow-lg backdrop-blur transition-[transform,opacity] duration-300",
        on ? "opacity-100" : "scale-[0.97] opacity-80",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-bold leading-tight">{lead.companyName}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={cn("size-2 shrink-0 rounded-full", status.dot)} />
            {status.text}
            {noSpot && " · not on the map yet"}
          </p>
        </div>
        <Link
          href={`/pipeline?show=all&id=${encodeURIComponent(lead.key)}`}
          onClick={(e) => e.stopPropagation()}
          className="press shrink-0 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted"
        >
          Open
        </Link>
      </div>

      {subject ? (
        <div className="mt-3 rounded-lg bg-muted px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Mail className="size-3.5" /> {to ? `To ${to}` : "Email"}
          </p>
          <p className="mt-1 truncate text-sm font-semibold">{subject}</p>
          {body && <p className="mt-0.5 line-clamp-3 text-[13px] leading-snug text-muted-foreground">{body}</p>}
        </div>
      ) : (
        <div className="mt-3 rounded-lg bg-muted px-3 py-2.5 text-[13px]">
          {lead.topProblem ? <Marked text={lead.topProblem} plain={lead.sector === "Startups"} /> : <span className="text-muted-foreground">{lead.skipReason ?? "Not checked yet."}</span>}
        </div>
      )}

      {!subject && phone && (
        <div className="mt-2.5 flex gap-2" onClick={(e) => e.stopPropagation()}>
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="press flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted">
            <Phone className="size-3.5" /> Call
          </a>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="press flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-semibold hover:bg-muted">
              <MessageCircle className="size-3.5" /> WhatsApp
            </a>
          )}
        </div>
      )}
    </article>
  );
}
