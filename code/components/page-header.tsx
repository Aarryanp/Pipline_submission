import { BlurWords } from "@/components/scroll-fx";
import { cn } from "@/lib/utils";

// Every screen's header, the same everywhere: the title on the left, one short
// line saying what the screen is for, and the screen's main button on the
// right (under the title on phones). The title's words come into focus one
// by one when the screen opens.
// tabbed: the screen sits under its own tabs (Profile, Resume, Settings), so
// on phones the title and line are hidden (the tabs already say where you are).
export function PageHeader({ title, description, actions, tabbed }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; tabbed?: boolean }) {
  return (
    <div className={cn("mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8", tabbed && "max-sm:sr-only")}>
      <div className="min-w-0">
        <BlurWords as="h1" eager text={title} className="text-[24px] font-bold leading-tight tracking-[-0.025em] sm:text-[28px] lg:text-[34px]" />
        {description && (
          <p className="settle mt-1 max-w-2xl text-[14px] text-muted-foreground sm:text-[15px]" style={{ "--i": 4 } as React.CSSProperties}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">{actions}</div>}
    </div>
  );
}
