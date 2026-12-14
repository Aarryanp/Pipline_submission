import Link from "next/link";
import { Bookmark, Check, Clock, IndianRupee, MapPin } from "lucide-react";
import type { Match } from "@/lib/match";
import { KIND_LABEL, daysLeft, deadlineText, matchPercent, placeText } from "@/lib/opportunity-format";
import { cn } from "@/lib/utils";
import { OrgLogo } from "./org-logo";
import { SOURCE_LABEL, sourceOf } from "@/lib/more-sources";

// One opportunity in the list (a row inside one bordered box): who, what,
// money, place, deadline, how well it fits and the first reasons why. The
// whole row opens the detail; the open one gets a dark bar on its left.
export function OppRow({ m, href, onSelect, selected, laptopOnly, saved, index }: { m: Match; href?: string; onSelect?: () => void; selected: boolean; laptopOnly?: boolean; saved: boolean; index: number }) {
  const o = m.opportunity;
  const left = daysLeft(o.deadline);
  const fit = matchPercent(m);
  const cls = cn(
    "pp-mask-rise group flex w-full gap-3.5 border-t border-border px-5 py-4 text-left transition-colors first:border-t-0 hover:bg-muted/50",
    // laptopOnly: nothing is open on a phone yet, so only laptops mark it.
    selected && (laptopOnly ? "lg:bg-muted lg:shadow-[inset_3px_0_0_var(--primary)] lg:hover:bg-muted" : "bg-muted shadow-[inset_3px_0_0_var(--primary)] hover:bg-muted"),
  );
  const style = { "--i": Math.min(index, 10) } as React.CSSProperties;
  const body = (
    <>
      <OrgLogo src={o.logo} name={o.org} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="line-clamp-2 text-[15px] font-bold leading-snug">{o.title}</p>
            <p className="truncate text-[13px] text-muted-foreground">{o.org}</p>
          </div>
          <FitBadge fit={fit} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-muted-foreground">
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">{KIND_LABEL[o.kind]}</span>
          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold text-muted-foreground">{SOURCE_LABEL[sourceOf(o)]}</span>
          {o.pay && (
            <span className="flex items-center gap-1 text-foreground">
              <IndianRupee className="size-3" />
              {o.pay.replace(/₹/g, "")}
            </span>
          )}
          {placeText(o) && (
            <span className="flex items-center gap-1">
              <MapPin className="size-3" />
              {placeText(o)}
            </span>
          )}
          {deadlineText(o.deadline) && (
            <span className={cn("flex items-center gap-1", left !== null && left <= 3 && "text-destructive")}>
              <Clock className="size-3" />
              {deadlineText(o.deadline)}
            </span>
          )}
          {saved && (
            <span className="flex items-center gap-1 text-ok-ink">
              <Bookmark className="size-3 fill-current" /> Saved
            </span>
          )}
        </div>
        {m.reasons.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {m.reasons.slice(0, 2).map((r) => (
              <li key={r} className="flex items-center gap-1 rounded-full bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok-ink">
                <Check className="size-3" />
                {r}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
  return onSelect ? (
    <button type="button" onClick={onSelect} style={style} className={cls} aria-pressed={selected}>
      {body}
    </button>
  ) : (
    <Link href={href ?? "/opportunities"} scroll={false} style={style} className={cls}>
      {body}
    </Link>
  );
}

// A small ring that fills to show how well it fits.
export function FitBadge({ fit, size = 44 }: { fit: number; size?: number }) {
  const r = 15.5;
  const c = 2 * Math.PI * r;
  const tone = fit >= 75 ? "var(--ok)" : fit >= 55 ? "var(--muted-foreground)" : "var(--input)";
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }} title={`${fit}% match`}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" stroke="var(--muted)" strokeWidth="4" />
        <circle cx="18" cy="18" r={r} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(fit / 100) * c} ${c}`} className="pp-ring" />
      </svg>
      <span className="text-xs font-bold tabular-nums">{fit}%</span>
    </span>
  );
}
