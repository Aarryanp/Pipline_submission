import Link from "next/link";
import { BookmarkCheck, Compass, ListChecks, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// The first row of pills on Opportunities: Browse (the listings) and My
// applications (what you saved). The second row, under Browse, picks the
// kind (For you, Internships, Jobs, Hackathons, Competitions).
type Section = { key: string; label: string; short?: string; href: string; icon: LucideIcon };
const SECTIONS: Section[] = [
  { key: "browse", label: "Browse", href: "/opportunities", icon: Compass },
  { key: "applications", label: "My applications", short: "My list", href: "/tracker", icon: BookmarkCheck },
  { key: "joined", label: "Joined", href: "/joined", icon: ListChecks }, // Brief2Proof
];

export function OpportunitiesSections({ active, counts = {} }: { active: string; counts?: Partial<Record<string, React.ReactNode>> }) {
  return (
    // Phones: one row of three equal parts that always fits the screen.
    <nav aria-label="Opportunities" className="mb-4 grid grid-cols-3 gap-1 rounded-full border border-border bg-card p-1 sm:flex sm:gap-2 sm:border-0 sm:bg-transparent sm:p-0">
      {SECTIONS.map((s) => {
        const on = s.key === active;
        return (
          <Link
            key={s.key}
            href={s.href}
            prefetch
            transitionTypes={["tab"]}
            aria-current={on ? "page" : undefined}
            className={cn(
              "press inline-flex h-9 min-w-0 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-semibold transition-colors sm:h-10 sm:gap-2 sm:border sm:px-4 sm:text-sm",
              on ? "bg-primary text-primary-foreground sm:border-primary" : "text-muted-foreground sm:border-border sm:bg-card sm:text-foreground sm:hover:border-foreground/30",
            )}
          >
            <s.icon className="size-4 max-sm:hidden" />
            <span className="truncate sm:hidden">{s.short ?? s.label}</span>
            <span className="max-sm:hidden">{s.label}</span>
            {counts[s.key]}
          </Link>
        );
      })}
    </nav>
  );
}
