import Link from "next/link";
import { PipFigure, type PipMood } from "@/components/pip/pip-figure";
import { buttonVariants } from "@/components/ui/button";

// The page for a wrong link or a screen that broke: Pip, one plain line,
// and a way back. Used by app/not-found.tsx and the error pages.
export function Oops({ mood, title, line, action }: { mood: PipMood; title: string; line: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-6 py-16 text-center">
      <PipFigure mood={mood} size={88} />
      <h1 className="mt-6 text-[26px] font-bold tracking-[-0.025em] lg:text-[32px]">{title}</h1>
      <p className="mt-2 max-w-sm text-[15px] text-muted-foreground">{line}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        {action}
        <Link href="/home" className={buttonVariants({ variant: action ? "outline" : "default" })}>
          Go to Home
        </Link>
      </div>
    </div>
  );
}
