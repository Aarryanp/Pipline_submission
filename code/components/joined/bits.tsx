import { Check, CircleHelp, Minus, X } from "lucide-react";
import { VERDICT_LABEL, type Verdict } from "@/lib/brief2proof";
export { nextDate, dayText } from "@/lib/brief2proof";
import { cn } from "@/lib/utils";

// Small shared pieces of the Joined screens (Brief2Proof).

// How many requirements are done, as a ring. Green once every one is done.
export function ProofRing({ done, total, size = 56 }: { done: number; total: number; size?: number }) {
  const r = 15.5;
  const c = 2 * Math.PI * r;
  const share = total ? done / total : 0;
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }} title={`${done} of ${total} done`}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" stroke="var(--muted)" strokeWidth="4" />
        <circle cx="18" cy="18" r={r} fill="none" stroke={share === 1 ? "var(--ok)" : "var(--foreground)"} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${share * c} ${c}`} className="pp-ring" />
      </svg>
      <span className="text-xs font-bold tabular-nums">
        {done}/{total}
      </span>
    </span>
  );
}

const VERDICT_STYLE: Record<Verdict, { icon: typeof Check; cls: string }> = {
  shown: { icon: Check, cls: "bg-ok-soft text-ok-ink" },
  missing: { icon: Minus, cls: "bg-destructive-soft text-destructive" },
  conflicts: { icon: X, cls: "bg-destructive-soft text-destructive" },
  unsure: { icon: CircleHelp, cls: "bg-muted text-muted-foreground" },
};

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const v = VERDICT_STYLE[verdict];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", v.cls, className)}>
      <v.icon className="size-3" strokeWidth={3} /> {VERDICT_LABEL[verdict]}
    </span>
  );
}

export const KIND_WORD = { deliverable: "To hand in", rule: "Rule", judging: "Judging" } as const;
