import type { Frame } from "@/lib/frames";

// "What a customer sees" (7 Dec): the page opening on Google's test phone,
// frame by frame, with the time under each. Blank or half-drawn frames say
// more to a shop owner than a score does. Frames are small JPEGs Google sent
// with the speed check (saved then, never fetched again).
export function LoadingFrames({ frames, loadSeconds, tone = "app" }: { frames: Frame[]; loadSeconds: number | null; tone?: "app" | "page" }) {
  if (frames.length < 2) return null;
  const muted = tone === "page" ? "text-neutral-500" : "text-muted-foreground";
  const border = tone === "page" ? "border-neutral-200 bg-neutral-50" : "border-border bg-muted";
  return (
    <figure>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
        {frames.map((f) => (
          <div key={f.ms} className="flex shrink-0 flex-col items-center gap-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.data} alt={`The page ${(f.ms / 1000).toFixed(1)} seconds after opening`} className={`h-32 w-auto rounded-md border object-contain ${border}`} />
            <span className={`text-xs tabular-nums ${muted}`}>{(f.ms / 1000).toFixed(1)} s</span>
          </div>
        ))}
      </div>
      <figcaption className={`mt-1.5 text-sm ${muted}`}>
        What a visitor sees while the site opens on a phone{loadSeconds ? `. The main content shows at about ${loadSeconds} s` : ""}. Frames from Google PageSpeed Insights.
      </figcaption>
    </figure>
  );
}
