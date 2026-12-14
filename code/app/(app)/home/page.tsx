import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, cache } from "react";
import { connection } from "next/server";
import { ChevronRight, Sparkles } from "lucide-react";
import { getLeads, getMatchProfile, getViewer } from "@/lib/data";
import { opportunitiesFor } from "@/lib/agent/opportunities";
import { daysLeft, matchPercent, matchWords, placeText } from "@/lib/opportunity-format";
import { SOURCE_LABEL, sourceOf } from "@/lib/more-sources";
import type { LeadCard } from "@/lib/types";
import { Fold } from "@/components/fold";
import { PushAsk } from "@/components/push-controls";
import { StatsBand, StatsBandLoading } from "@/components/stats-band";
import { BlurWords } from "@/components/scroll-fx";
import { Mark, Marked } from "@/components/mark";
import type { StudentForMatch } from "@/lib/match";
import { buttonVariants } from "@/components/ui/button";
import { LoadingHome } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home · Pipline" };

// Home: at the top, two spotlight cards with the best next step on each side
// (the best opportunity today, and the email that's ready to send; Aarryan
// picked this on 5 Dec). Below, "What your agent did", which can be hidden:
// two rows, each ending in one black step with the one thing to do:
// - Opportunities: Olostep read the Unstop listings, the ones that fit you,
//   then the good fits that close soon.
// - Clients: Olostep found and read the businesses, Google measured them,
//   Gemini drafted the emails, then what waits for your OK.
// The Opportunities row reads listings (the slow part), so it loads on its
// own and the rest of Home shows straight away.
export default function HomePage() {
  return (
    <Screen>
      <Reveal fallback={<LoadingHome />}>
        <Home />
      </Reveal>
    </Screen>
  );
}

type Last = { n?: string; label: string; href: string; button: string };

// "1 email" / "2 emails".
const say = (n: number, one: string, many: string) => (n === 1 ? one : many);

async function Home() {
  await connection();
  const [viewer, { student, example, signedIn }, leads] = await Promise.all([getViewer(), getMatchProfile(), getLeads()]);
  const name = viewer?.student?.name?.split(" ")[0];
  const hour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // Clients: how far the agent got with each business.
  const all = leads.leads;
  const read = all.filter((l) => l.stage !== "found").length;
  const toFix = all.filter((l) => l.stage !== "found" && l.stage !== "skipped").length;
  const drafted = all.filter((l) => l.pitchId).length;
  const drafts = all.filter((l) => l.stage === "needs_approval" || l.followUpDue);
  const replied = all.filter((l) => l.stage === "replied");
  const sent = all.filter((l) => l.stage === "sent" || l.stage === "opened");
  // Startups are found across India (7 Dec), so they don't name one city.
  const allStartups = all.length > 0 && all.every((l) => l.sector === "Startups");
  const city = allStartups ? null : topCity(all.map((l) => l.city));

  let clientsLast: Last;
  if (!all.length) {
    clientsLast = { label: "Find your first businesses.", href: "/search", button: "Find businesses" };
  } else if (drafts.length) {
    clientsLast = { n: String(drafts.length), label: say(drafts.length, "waits for your OK", "wait for your OK"), href: `/pipeline?show=needs&id=${drafts[0].key}`, button: "Review" };
  } else if (replied.length) {
    clientsLast = { n: String(replied.length), label: say(replied.length, "business replied", "businesses replied"), href: `/pipeline?show=replied&id=${replied[0].key}`, button: "Open" };
  } else if (sent.length) {
    clientsLast = { n: String(sent.length), label: "sent, waiting for a reply", href: "/pipeline?show=sent", button: "See them" };
  } else {
    clientsLast = { n: "0", label: "emails waiting for you", href: "/search", button: "Find more" };
  }

  return (
    <>
      <header className="mb-5 lg:mb-7">
        <BlurWords as="h1" eager text={`${hello}${name ? `, ${name}` : ""}.`} className="text-[23px] font-extrabold leading-tight tracking-[-0.025em] sm:text-[28px] lg:text-[34px]" />
        <p className="settle mt-1 text-[14px] text-muted-foreground sm:text-[15px] lg:text-base" style={{ "--i": 4 } as React.CSSProperties}>
          Here&apos;s what to do next.
          {!signedIn && (
            <>
              {" "}You&apos;re looking around with example data.{" "}
              <Link href="/sign-in" className="font-semibold text-foreground underline underline-offset-4 hover:opacity-70">
                Sign in
              </Link>{" "}
              to use your own.
            </>
          )}
          {signedIn && example && (
            <>
              {" "}
              <Link href="/profile" className="font-semibold text-foreground underline underline-offset-4 hover:opacity-70">
                Add your skills
              </Link>{" "}
              so your matches are about you.
            </>
          )}
        </p>
      </header>

      {signedIn && !leads.hasProfile && (
        <Link
          href="/onboarding"
          className="settle press-soft mb-5 flex items-center gap-4 rounded-card border border-border bg-card p-5 transition-colors hover:border-foreground/25"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted">
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold">Finish setting up</span>
            <span className="block text-sm text-muted-foreground">A few questions so the agent knows what you offer.</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
      )}

      {signedIn && leads.hasProfile && <PushAsk />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Suspense fallback={<div className="skeleton h-[248px] rounded-card" />}>
          <OpportunitySpotlight student={student} examples={!signedIn} />
        </Suspense>
        <ClientSpotlight leads={all} />
      </div>

      <Fold title="What your agent did" storageKey="pp-home-flows">
        <Suspense fallback={<StatsBandLoading title="Opportunities read for you" />}>
          <OpportunitiesBand student={student} examples={!signedIn} />
        </Suspense>

        <StatsBand
          index={2}
          flow
          example={leads.sample}
          title="Clients the agent checked"
          note={`${leads.sample ? "Clinics in Nagpur." : allStartups ? "Startups across India." : city ? `Local businesses in ${city}.` : "Local businesses that need your skills."} Each step works on the businesses from the step before it. One dot is one business.`}
          action={{ href: clientsLast.href, label: clientsLast.n && clientsLast.n !== "0" ? `${clientsLast.button}: ${clientsLast.n} ${clientsLast.label}` : clientsLast.button }}
          stats={[
            { value: all.length, label: say(all.length, "business found", "businesses found"), by: "Olostep searched the web", hint: `Businesses Olostep found on the web${leads.sample ? " in Nagpur" : city ? ` in ${city}` : ""}. One dot is one business.`, href: "/pipeline?show=all", chart: { type: "dots", total: all.length, filled: all.length, caption: all.length ? `All ${all.length} go to the next step` : "None yet" } },
            { value: read, label: say(read, "website read", "websites read"), by: "Olostep read every page", hint: "Websites read, looking for problems you can fix.", href: "/pipeline?show=all", chart: { type: "dots", total: all.length, filled: read, caption: `${read} of ${all.length} businesses` } },
            allStartups
              ? { value: toFix, label: say(toFix, "startup to write to", "startups to write to"), by: "Their website opens", hint: "Startups whose website works, so there's someone to write to. Startups get no speed test.", href: "/pipeline?show=all", chart: { type: "dots", total: all.length, filled: toFix, caption: `${toFix} of ${all.length} businesses` } }
            : { value: toFix, label: say(toFix, "site with a real problem", "sites with a real problem"), by: "Measured by Google PageSpeed", hint: "Sites with a measured problem. Only these get an email.", href: "/pipeline?show=all", chart: { type: "dots", total: all.length, filled: toFix, caption: `${toFix} of ${all.length} businesses` } },
            { value: drafted, label: say(drafted, "email drafted", "emails drafted"), by: "Written by Gemini", hint: "Drafts waiting for you to read and send.", href: "/pipeline?show=all", chart: { type: "dots", total: all.length, filled: drafted, caption: `${drafted} of ${all.length} businesses` } },
          ]}
        />
      </Fold>
    </>
  );
}

// Opportunities: what was read, what fits, what closes soon.
// Both the spotlight and the row read the same listings: once per page load.
const forYou = cache((student: StudentForMatch, examples: boolean) => opportunitiesFor(student, "for-you", "", examples));

async function OpportunitiesBand({ student, examples }: { student: StudentForMatch; examples: boolean }) {
  const feed = await forYou(student, examples);
  // A "good fit" is 70% or more, so the best match is always one of them
  // (5 Dec: "0 fit you well" next to "82% best match" didn't add up).
  const fits = feed.matches.map((m) => matchPercent(m));
  const good = feed.matches.filter((m) => matchPercent(m) >= 70);
  const soon = good.filter((m) => {
    const d = daysLeft(m.opportunity.deadline);
    return d !== null && d >= 0 && d <= 7;
  });
  // The highest share of asked skills you have (ties: the higher-ranked one).
  const best = feed.matches.reduce<(typeof feed.matches)[number] | undefined>((b, m) => (!b || matchPercent(m) > matchPercent(b) ? m : b), undefined);
  const open = (id: string) => `/opportunities?o=${id.replace("unstop:", "")}`;

  // The small breakdowns, from the same listings, each row with its own label.
  const kinds = [
    ["internships", "Internships"],
    ["jobs", "Jobs"],
    ["hackathons", "Hackathons"],
    ["competitions", "Competitions"],
  ] as const;
  // Which sites these listings came from, named the same way as on Opportunities.
  const sites = [...new Set(feed.matches.map((m) => SOURCE_LABEL[sourceOf(m.opportunity)]))];
  const siteText = sites.length > 1 ? `${sites.slice(0, -1).join(", ")} and ${sites.at(-1)}` : (sites[0] ?? "Unstop");
  // Only the kinds you asked for: a row of 0 looked like a broken count.
  const kindRows = kinds.map(([k, label]) => ({ label, value: feed.matches.filter((m) => m.opportunity.kind === k).length })).filter((r, _, all) => r.value > 0 || all.every((x) => x.value === 0));
  const fitRows = [
    { label: "90% or more", lo: 90, hi: 101 },
    { label: "80 to 89%", lo: 80, hi: 90 },
    { label: "70 to 79%", lo: 70, hi: 80 },
    { label: "Under 70%", lo: 0, hi: 70 },
  ];
  const closeRows = [
    { label: "Today", lo: 0, hi: 0 },
    { label: "Tomorrow", lo: 1, hi: 1 },
    { label: "In 2 to 3 days", lo: 2, hi: 3 },
    { label: "In 4 to 7 days", lo: 4, hi: 7 },
  ];
  const left = (m: (typeof soon)[number]) => daysLeft(m.opportunity.deadline) ?? -1;

  const action = soon.length
    ? { href: open(soon[0].opportunity.id), label: say(soon.length, "1 good fit closes this week", `${soon.length} good fits close this week`) }
    : best
      ? { href: open(best.opportunity.id), label: "Open your best match" }
      : { href: feed.pending.length ? "/opportunities" : "/profile", label: feed.pending.length ? "Open Opportunities" : "Add skills" };

  return (
    <StatsBand
      index={1}
      title="Opportunities read for you"
      note={feed.pending.length && !best ? "Your matches are being read now. Give it about a minute." : "Open internships, jobs and hackathons, matched to your skills."}
      action={action}
      stats={[
        {
          value: feed.matches.length,
          label: say(feed.matches.length, "open listing picked for you", "open listings picked for you"),
          by: `Olostep read them on ${siteText}`,
          hint: `Open listings for the kinds of work you want, from ${siteText}.`,
          href: "/opportunities",
          chart: { type: "rows", rows: kindRows },
        },
        {
          value: good.length,
          label: say(good.length, "good fit for you", "good fits for you"),
          by: "70% match or more with your skills",
          hint: "Listings that fit 70% or more of your skills.",
          href: "/opportunities",
          chart: { type: "rows", rows: fitRows.map((r) => ({ label: r.label, value: fits.filter((f) => f >= r.lo && f < r.hi).length, strong: r.lo >= 70 })) },
        },
        {
          value: soon.length,
          label: say(soon.length, "good fit closes this week", "good fits close this week"),
          by: "From each listing's deadline",
          hint: "Good fits that close within a week.",
          href: "/opportunities",
          chart: { type: "rows", rows: closeRows.map((r) => ({ label: r.label, value: soon.filter((m) => left(m) >= r.lo && left(m) <= r.hi).length })) },
        },
        {
          value: best ? matchPercent(best) : 0,
          unit: "%",
          // The title is the point here, so it's shown big (6 Dec: "Build Setu
          // should be emphasised rather than the visual beneath").
          label: "Your best match",
          name: best ? best.opportunity.title : undefined,
          by: best ? best.opportunity.org : "No matches yet",
          hint: best ? `${matchWords(best)}. The closest match of all ${feed.matches.length} listings.` : "Add skills to your profile and your best match shows here.",
          href: best ? open(best.opportunity.id) : "/opportunities",
          chart: { type: "meter", value: best ? matchPercent(best) : 0, line: 70, caption: "70% or more of what it asks for is a good fit." },
        },
      ]}
    />
  );
}

// Top left: the best opportunity for you today.
async function OpportunitySpotlight({ student, examples }: { student: StudentForMatch; examples: boolean }) {
  const feed = await forYou(student, examples);
  // The highest share of asked skills you have (ties: the higher-ranked one).
  const best = feed.matches.reduce<(typeof feed.matches)[number] | undefined>((b, m) => (!b || matchPercent(m) > matchPercent(b) ? m : b), undefined);
  if (!best) {
    return (
      <Spotlight
        eyebrow="Opportunities"
        title={feed.pending.length ? "Reading the newest listings" : "Add your skills to get matches"}
        sub={feed.pending.length ? "Your matches will be ready in about a minute." : "Add your skills and your matches show here."}
        primary={feed.pending.length ? { href: "/opportunities", label: "Open Opportunities" } : { href: "/profile", label: "Add skills" }}
      />
    );
  }
  const o = best.opportunity;
  const more = feed.matches.filter((m) => m !== best && matchPercent(m) >= 70).length;
  const days = daysLeft(o.deadline);
  return (
    <Spotlight
      eyebrow="Best match today"
      title={o.title}
      sub={[o.org, placeText(o), o.pay].filter(Boolean).join(" · ")}
      stats={[
        { value: <Mark>{matchPercent(best)}%</Mark>, label: "match" },
        ...(days !== null && days >= 0 ? [{ value: days === 0 ? "Today" : say(days, "1 day", `${days} days`), label: days === 0 ? "last day to apply" : "left to apply" }] : []),
      ]}
      primary={{ href: `/opportunities?o=${o.id.replace("unstop:", "")}`, label: "Open it" }}
      secondary={{ href: "/opportunities", label: more ? say(more, "1 more good fit", `${more} more good fits`) : "See all" }}
    />
  );
}

// Top right: the email that's ready to send, or the next thing to do for clients.
function ClientSpotlight({ leads }: { leads: LeadCard[] }) {
  const drafts = leads.filter((l) => l.stage === "needs_approval" || l.followUpDue);
  const replied = leads.filter((l) => l.stage === "replied");
  const sent = leads.filter((l) => l.stage === "sent" || l.stage === "opened");
  const where = (l: LeadCard) => [l.sector, l.city].filter(Boolean).join(" · ");
  if (drafts.length) {
    const d = drafts[0];
    return (
      <Spotlight index={1}
        eyebrow="Ready to send"
        title={d.companyName}
        sub={where(d)}
        proof={d.followUpDue ? "Follow-up ready: no reply yet" : d.topProblem}
        plainProof={d.sector === "Startups"}
        primary={{ href: `/pipeline?show=needs&id=${d.key}`, label: "Review email" }}
        secondary={drafts.length > 1 ? { href: "/pipeline?show=needs", label: `${drafts.length - 1} more waiting` } : { href: "/pipeline", label: "All clients" }}
      />
    );
  }
  if (replied.length) {
    const r = replied[0];
    return (
      <Spotlight index={1}
        eyebrow="They replied"
        title={r.companyName}
        sub={where(r)}
        stats={replied.length > 1 ? [{ value: String(replied.length - 1), label: "more replied" }] : []}
        primary={{ href: `/pipeline?show=replied&id=${r.key}`, label: "Read the reply" }}
        secondary={{ href: "/pipeline", label: "All clients" }}
      />
    );
  }
  if (sent.length) {
    return (
      <Spotlight index={1}
        eyebrow="Waiting for replies"
        title={say(sent.length, "1 email sent", `${sent.length} emails sent`)}
        sub="Follow-ups go out once a day until someone replies or says no."
        primary={{ href: "/search", label: "Find more businesses" }}
        secondary={{ href: "/pipeline?show=sent", label: "See them" }}
      />
    );
  }
  return (
    <Spotlight index={1}
      eyebrow="Clients"
      title={leads.length ? "No emails waiting for you" : "Find your first clients"}
      sub={leads.length ? "Find more businesses." : "Find local businesses whose websites need your skills."}
      primary={{ href: "/search", label: "Find businesses" }}
      secondary={leads.length ? { href: "/pipeline", label: "All clients" } : undefined}
    />
  );
}

type Link_ = { href: string; label: string };

// One spotlight card: what, why, and the one thing to do.
function Spotlight({
  eyebrow,
  title,
  sub,
  proof,
  plainProof = false,
  stats = [],
  primary,
  secondary,
  index = 0,
}: {
  index?: number;
  eyebrow: string;
  title: string;
  sub: string;
  proof?: string | null;
  plainProof?: boolean;
  stats?: { value: React.ReactNode; label: string }[];
  primary: Link_;
  secondary?: Link_;
}) {
  return (
    // The card opens from its bottom edge up, like a picture being revealed.
    <section style={{ "--i": index } as React.CSSProperties} className="pp-unveil flex min-w-0 flex-col rounded-card border border-border bg-card p-4 sm:min-h-[248px] sm:p-5 lg:p-6">
      <p className="text-xs font-bold tracking-[0.06em] text-muted-foreground uppercase">{eyebrow}</p>
      <h2 className="mt-1.5 line-clamp-2 text-[18px] leading-snug font-extrabold tracking-tight sm:text-[21px]">{title}</h2>
      {sub && <p className="mt-0.5 truncate text-[14px] text-muted-foreground sm:text-[15px]">{sub}</p>}
      {(proof || stats.length > 0) && (
        <div className="mt-4 flex flex-wrap items-end gap-x-7 gap-y-3">
          {proof && (
            <p className="max-w-[420px] text-[17px] leading-snug font-bold tracking-tight sm:text-[20px]">
              <Marked text={proof} plain={plainProof} />
            </p>
          )}
          {stats.map((st) => (
            <div key={st.label}>
              <p className="text-[26px] leading-none font-extrabold tracking-tight tabular-nums sm:text-[30px]">{st.value}</p>
              <p className="mt-1 text-[13px] text-muted-foreground">{st.label}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-4 sm:pt-5">
        <Link href={primary.href} transitionTypes={["nav-forward"]} className={cn(buttonVariants(), "rounded-full px-5")}>
          {primary.label}
        </Link>
        {secondary && (
          <Link href={secondary.href} className={cn(buttonVariants({ variant: "outline" }), "rounded-full px-5")}>
            {secondary.label}
          </Link>
        )}
      </div>
    </section>
  );
}

// The city most of your businesses are in.
function topCity(cities: (string | null)[]): string | null {
  const count = new Map<string, number>();
  for (const c of cities) if (c) count.set(c, (count.get(c) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
