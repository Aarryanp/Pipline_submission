import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ChevronRight, Map as MapIcon, MessageCircle, Phone, Search, Sparkles } from "lucide-react";
import { whatsappLink } from "@/lib/maps-parse";
import { getLeads, getMyPitches } from "@/lib/data";
import type { LeadCard, PitchDetail, Stage } from "@/lib/types";
import { ClientsInbox } from "@/components/clients-inbox";
import { STAGE_STATUS as STATUS } from "@/lib/stage-status";
import { LoadingClients } from "@/components/loading";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/ui/badge";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { BlurWords } from "@/components/scroll-fx";
import { SampleNote } from "@/components/sample-note";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Marked } from "@/components/mark";
import { PitchReview } from "../pitch/[id]/review";
import { SearchForm } from "../search/search-form";
import { findsLeftToday } from "@/lib/find-limit";
import { getSessionUser } from "@/lib/auth";
import { gmailConnection } from "@/lib/gmail";
import { CheckNow } from "./check-now";
import { pinsFor, samplePins } from "@/lib/maps-pins";
import { BusinessLinks } from "@/components/business-links";

export const metadata: Metadata = { title: "Clients · Pipline" };

// Clients, as an inbox. Left: every business the agent checked, with filters
// (Needs you first). Right: the one you picked, with what we found and the
// email, so you can approve without leaving the page. Everything is loaded
// at once and switched in the browser (components/clients-inbox.tsx), so
// filters and picking a business are instant. Results has the numbers;
// Find businesses starts a new run.
type Params = { show?: string; id?: string };

export default function PipelinePage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Screen>
      <Reveal fallback={<LoadingClients />}>
        <Inbox searchParams={searchParams} />
      </Reveal>
    </Screen>
  );
}

async function Inbox({ searchParams }: { searchParams: Promise<Params> }) {
  // The businesses and every pitch at the same time, so the inbox can
  // switch without asking the server again.
  const [{ leads, sample, signedIn, hasProfile }, pitches, p] = await Promise.all([getLeads(), getMyPitches(), searchParams]);
  // Phone numbers from Google Maps (saved; never waits on Google).
  const [maps, gmail] = await Promise.all([
    sample ? samplePins(leads) : pinsFor(leads),
    // Gmail connected? Then Approve sends from here; if not, emails open in your own mail.
    sample ? null : getSessionUser().then((u) => (u ? gmailConnection(u.id) : null)).catch(() => null),
  ]);

  // No businesses yet: a different page, centred on finding the first ones
  // (Aarryan picked layout A on 5 Dec). After a run it turns into the inbox.
  if (signedIn && !sample && !leads.length) {
    const viewerId = (await getSessionUser())?.id ?? "";
    return (
      <div className="flex flex-col items-center pt-2 lg:pt-6">
        <p className="text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">Clients</p>
        <BlurWords as="h1" eager text="Find your first clients" className="mt-2 text-center text-[30px] leading-tight font-extrabold tracking-[-0.03em] lg:text-[42px]" />
        <p className="mt-2 mb-7 max-w-[620px] text-center text-[15px] text-muted-foreground lg:text-base">
          Find local businesses whose websites have a problem you can fix, with a draft email for each.
        </p>
        <SearchForm signedIn layout="hero" left={await findsLeftToday(viewerId)} />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Clients"
        description="Businesses with a website problem you can fix, and startups you can ask for work."
        actions={
          <>
            {/* Phones: the three fit on one row (they wrapped to two). */}
            <Link href="/map" transitionTypes={["nav-forward"]} className={cn(buttonVariants({ variant: "outline" }), "max-sm:px-3.5")}>
              <MapIcon /> Map
            </Link>
            <Link href="/results" transitionTypes={["nav-forward"]} className={cn(buttonVariants({ variant: "outline" }), "max-sm:px-3.5")}>
              <BarChart3 /> Results
            </Link>
            <Link href="/search" transitionTypes={["nav-forward"]} className={cn(buttonVariants(), "max-sm:flex-1 max-sm:px-3.5")}>
              <Search /> <span className="sm:hidden">Find more</span>
              <span className="max-sm:hidden">Find businesses</span>
            </Link>
          </>
        }
      />

      {signedIn && !hasProfile && (
        <Link href="/onboarding" className="press-soft mb-4 flex items-center gap-3 rounded-card bg-primary p-4 text-primary-foreground">
          <span className="flex size-10 items-center justify-center rounded-full bg-primary-foreground/15">
            <Sparkles className="size-5" />
          </span>
          <span className="flex-1">
            <span className="block font-bold">Finish setting up</span>
            <span className="block text-sm text-primary-foreground/80">A few questions so the agent knows what you offer.</span>
          </span>
          <ChevronRight className="size-5" />
        </Link>
      )}
      {sample && <SampleNote signedIn={signedIn} />}

      <ClientsInbox
        leads={leads}
        panes={Object.fromEntries(leads.map((l) => [l.key, <Pane key={l.key} card={l} pitch={l.pitchId ? pitches[l.pitchId] : undefined} signedIn={signedIn && !sample} gmail={Boolean(gmail)} phone={maps.phones[l.key] ?? phoneIn(l.skipReason)} />]))}
        initialShow={p.show}
        initialId={p.id}
      />
    </>
  );
}

// The right side: the pitch to review, or, for a business with no email
// yet, what we know and why there's no draft.
// "Real problem found, but no email. Phone: 0712 …" -> the number.
const phoneIn = (s: string | null) => s?.match(/Phone:\s*([+\d][\d\s-]{6,})/)?.[1]?.trim() ?? null;

function Pane({ card, pitch, signedIn, phone, gmail }: { card: LeadCard; pitch?: { pitch: PitchDetail; sample: boolean }; signedIn: boolean; phone: string | null; gmail: boolean }) {
  if (pitch) return <PitchReview key={pitch.pitch.id} pitch={pitch.pitch} sample={pitch.sample} inbox gmail={gmail} />;
  const startup = card.sector === "Startups";
  const why: Partial<Record<Stage, string>> = {
    // 7 Dec: "audited" also covers an email found but not written yet (the
    // writer was busy, or the check ran out of time), so Check again is offered.
    audited: startup ? "No draft yet: no email on their site, or the email wasn't written in time. Check again to try once more." : "Found a problem, but no draft yet: no email address, or the email wasn't written in time. Check again to try once more.",
    found: "The search stopped before checking this one. Check it now, it takes about a minute.",
    skipped: "Skipped: no measured problem, or no one to write to.",
  };
  return (
    <div className="p-5 lg:p-6">
      <div className="flex items-start gap-3">
        <Avatar name={card.companyName} className="size-11 text-base" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[20px] font-bold leading-tight tracking-tight">{card.companyName}</h2>
          <p className="truncate text-[13px] text-muted-foreground">{[card.sector, card.city, card.website].filter(Boolean).join(" · ")}</p>
          <BusinessLinks name={card.companyName} city={card.city} website={card.website} className="mt-2.5 flex flex-wrap gap-2" />
        </div>
        <Badge variant="skipped">{STATUS[card.stage].text}</Badge>
      </div>
      <h3 className="mt-6 text-xs font-bold tracking-wide text-muted-foreground uppercase">{startup ? "About this startup" : "What we found"}</h3>
      {card.topProblem ? (
        <p className="mt-2 rounded-lg border border-border p-3.5 text-sm font-semibold"><Marked text={card.topProblem} plain={startup} /></p>
      ) : (
        <p className="mt-2 rounded-xl bg-muted p-3.5 text-sm">{card.skipReason ?? "Nothing we could prove yet."}</p>
      )}
      {why[card.stage] && <p className="mt-4 max-w-xl text-sm text-muted-foreground">{why[card.stage]}</p>}
      {/* No good email: reach them by phone or WhatsApp instead (number from Google Maps or their site). */}
      {card.stage === "audited" && phone && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">Contact by phone: {phone}</span>
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Phone /> Call
          </a>
          {whatsappLink(phone) && (
            <a href={whatsappLink(phone)!} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <MessageCircle /> WhatsApp
            </a>
          )}
        </div>
      )}
      {(card.stage === "found" || card.stage === "audited") && signedIn && <CheckNow companyId={card.key} again={card.stage === "audited"} />}
    </div>
  );
}
