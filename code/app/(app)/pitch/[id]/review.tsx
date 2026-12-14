import Link from "next/link";
import { ArrowUpRight, CheckCircle2, ExternalLink, Gauge, MessageCircleQuestion } from "lucide-react";
import type { PitchDetail } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/avatar";
import { Mark, Marked } from "@/components/mark";
import { cn } from "@/lib/utils";
import { EmailEditor } from "./email-editor";
import { AfterSend } from "./after-send";
import { SiteRead } from "./site-read";
import { BusinessLinks } from "@/components/business-links";
import { LoadingFrames } from "@/components/loading-frames";
import type { Frame } from "@/lib/frames";

// Pitch review, used in two places:
// - the full page (/pitch/[id]): the proof as boxes on the left (findings,
//   what Olostep read, the fix), with Google Maps and website links, the email on the right;
// - the right side of the Clients inbox: the same proof and email, lighter
//   (no box frames), with a link to the full page.
// gmail: the student connected Gmail, so emails send from here. Without it
// they open in the student's own mail (8 Dec).
export function PitchReview({ pitch, sample, inbox, frames, gmail = false }: { pitch: PitchDetail; sample: boolean; inbox?: boolean; frames?: { frames: Frame[]; loadSeconds: number | null } | null; gmail?: boolean }) {
  const hard = pitch.findings.filter((f) => f.hard);
  const meta = [pitch.company.sector, pitch.company.city, pitch.company.website].filter(Boolean).join(" · ");
  // A startup asked for work (7 Dec): no website problem needed.
  const forWork = pitch.pitchType === "generic";
  const allowed = forWork
    ? "A startup with no job post. This email asks if you can help."
    : hard.length > 0
      ? `${hard.length} ${hard.length === 1 ? "problem is" : "problems are"} measured by a tool, so this pitch is allowed.`
      : "Nothing is measured by a tool yet, so this can't be sent.";

  const findings = (
    <div className="flex flex-col gap-2.5">
      {pitch.findings.map((f, i) => (
        <div key={i} className={f.hard ? "rounded-lg border border-border bg-card p-3.5" : "rounded-lg border border-dashed border-border bg-muted p-3.5"}>
          {/* Wraps instead of spilling when the column is narrow (8 Dec: a
              big Windows monitor pushed the pill out of the box). */}
          <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <p className="min-w-0 text-sm font-bold">{f.problem}</p>
            {forWork ? (
              <Badge variant="outline" className="max-w-full whitespace-normal">From {f.source}</Badge>
            ) : f.hard ? (
              <Badge className="bg-mark text-on-mark">
                <CheckCircle2 className="size-3" /> Measured
              </Badge>
            ) : (
              <Badge variant="outline">
                <MessageCircleQuestion className="size-3" /> Opinion
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm">{f.hard ? <Marked text={f.evidence} /> : f.evidence}</p>
          <p className="mt-1 text-xs text-muted-foreground">Source: {f.source}</p>
        </div>
      ))}
    </div>
  );

  const fix = (sample || pitch.fixUrl) && (
    <>
      {sample && (
        <div className="flex flex-col gap-3">
          <SpeedBar label="Their site today" seconds={9.1} tone="before" />
          <SpeedBar label="Your fixed version" seconds={2.3} tone="after" />
        </div>
      )}
      {pitch.fixUrl && (
        <a href={pitch.fixUrl} target="_blank" className="press mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary">
          Open the fix <ExternalLink className="size-3.5" />
        </a>
      )}
    </>
  );

  // 6 Dec (Aarryan): no "preview their page" here; look at the business itself instead.
  const links = <BusinessLinks name={pitch.company.name} city={pitch.company.city} website={pitch.company.website} />;


  // After sending: the follow-up or the answer to their reply comes first.
  const email = (
    <>
    {!sample && <AfterSend id={pitch.id} status={pitch.status} thread={pitch.thread} hasEmail={Boolean(pitch.contact?.email)} to={gmail ? null : pitch.contact?.email} />}
    <EmailEditor
      id={pitch.id}
      sample={sample}
      status={pitch.status}
      contact={pitch.contact}
      bare={inbox}
      gmail={gmail}
      lead={forWork ? null : (hard[0] ?? null)}
      initial={{ subject: pitch.emailSubject, body: pitch.emailBody, personalLine: pitch.personalLine }}
    />
    </>
  );

  if (inbox) {
    return (
      <div className="@container p-4 sm:p-5 lg:p-6">
        {/* Name on its own row (never cut off on phones), then the buttons
            in one row under it: Maps, website, Full page. */}
        <div className="flex items-start gap-3">
          <Avatar name={pitch.company.name} className="size-11 text-base" />
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-[18px] font-bold leading-tight tracking-tight sm:text-[20px]">{pitch.company.name}</h2>
            <p className="truncate text-[13px] text-muted-foreground">{meta}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {links}
          <Link
            href={`/pitch/${pitch.id}`}
            transitionTypes={["nav-forward"]}
            className="press inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-3 py-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Full page <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        {/* Stacked unless this pane itself is very wide: the email first
            (it's what you act on), then the proof behind it. 8 Dec: it used
            to split on any screen 1536 px or wider (a 1920 monitor at 125%
            on Windows), which squeezed both halves and pushed text out of
            the boxes. Now it looks at the pane's own width, not the screen's. */}
        <div className="mt-5 grid gap-6 @[60rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <Part title={forWork ? "About this startup" : "What we found"} text={allowed}>
              {findings}
            </Part>
            {fix && <Part title="Your fix">{fix}</Part>}
          </div>
          <div className="order-first min-w-0 @[60rem]:order-none">{email}</div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="settle mb-5 flex items-center gap-3">
        <Avatar name={pitch.company.name} className="size-13 text-xl" />
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{pitch.company.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{meta}</p>
          <div className="mt-2.5">{links}</div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr] lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <Card className="settle" style={{ "--i": 1 } as React.CSSProperties}>
            <CardHeader>
              <CardTitle>{forWork ? "About this startup" : "What we found on their site"}</CardTitle>
              <CardDescription>{allowed}</CardDescription>
            </CardHeader>
            <CardContent>{findings}</CardContent>
          </Card>

          {frames && (
            <Card className="settle" style={{ "--i": 2 } as React.CSSProperties}>
              <CardHeader>
                <CardTitle>What their customers see</CardTitle>
                <CardDescription>Their home page opening on Google&apos;s test phone. Their company page shows this too.</CardDescription>
              </CardHeader>
              <CardContent>
                <LoadingFrames frames={frames.frames} loadSeconds={frames.loadSeconds} />
              </CardContent>
            </Card>
          )}

          {!sample && pitch.company.website && <SiteRead website={pitch.company.website} index={2} />}

          {fix && (
            <Card className="settle" style={{ "--i": 2 } as React.CSSProperties}>
              <CardHeader>
                <CardTitle>Your fix</CardTitle>
                <CardDescription>A new home page made for this pitch, so they can see the difference.</CardDescription>
              </CardHeader>
              <CardContent>{fix}</CardContent>
            </Card>
          )}

        </div>

        {/* Email first on phones; on a laptop it stays in view on the right. */}
        <div className="order-first min-w-0 lg:sticky lg:top-24 lg:order-none lg:self-start">{email}</div>
      </div>
    </>
  );
}

// A small labelled part of the inbox view (no box around it).
function Part({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {text && <p className="mt-0.5 text-[13px] text-muted-foreground">{text}</p>}
      <div className={cn(text ? "mt-2.5" : "mt-2")}>{children}</div>
    </section>
  );
}

// Time to open on a phone, as a bar (10 s = full width).
function SpeedBar({ label, seconds, tone }: { label: string; seconds: number; tone: "before" | "after" }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="flex items-center gap-1 tabular-nums">
          <Gauge className={tone === "after" ? "size-4 text-ok-ink" : "size-4 text-destructive"} /> <Mark>{seconds} s</Mark>
        </span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted">
        <div className={tone === "after" ? "h-full rounded-full bg-ok" : "h-full rounded-full bg-destructive"} style={{ width: `${Math.min(100, seconds * 10)}%` }} />
      </div>
    </div>
  );
}
