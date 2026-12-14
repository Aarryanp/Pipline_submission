import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Clock, Trophy, Users } from "lucide-react";
import { getJoined, type Joined } from "@/lib/joined";
import { progress } from "@/lib/brief2proof";
import { KIND_LABEL, daysLeft } from "@/lib/opportunity-format";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { OpportunitiesSections } from "@/components/opportunities-tabs";
import { SampleNote } from "@/components/sample-note";
import { OrgLogo } from "@/components/opportunity/org-logo";
import { ProofRing, nextDate } from "@/components/joined/bits";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Joined · Pipline" };

// Joined (Opportunities > Joined): the hackathons and competitions you
// joined. Each one has its brief read into a checklist (Brief2Proof), a team,
// and a check of your submission. Open one to see its dashboard.
export default function JoinedPage() {
  return (
    <Screen>
      <PageHeader title="Opportunities" description="Hackathons and competitions you joined." />
      <OpportunitiesSections active="joined" />
      <Reveal fallback={<Loading rows={2} />}>
        <List />
      </Reveal>
    </Screen>
  );
}

async function List() {
  await connection();
  const { items, sample, signedIn, needsSetup } = await getJoined();
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">Press Join on any hackathon or competition. Pipline reads its brief and turns it into a checklist for your team.</p>
      {sample && <SampleNote signedIn={signedIn}>A made-up hackathon, team and submission, so you can see how it works.</SampleNote>}
      {needsSetup && (
        <div className="mb-5 rounded-2xl bg-muted px-4 py-3 text-sm">
          <span className="font-bold">One database update needed.</span> Run brief2proof.sql in Supabase to start joining events.
        </div>
      )}
      {items.length === 0 && !needsSetup ? (
        <div className="rounded-2xl border-2 border-dashed border-border p-10 text-center">
          <p className="text-lg font-bold">Nothing joined yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Open a hackathon in Browse and press Join.</p>
          <Link href="/opportunities?k=hackathons" className={cn(buttonVariants(), "mt-4")}>
            <Trophy /> See hackathons
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((j, i) => (
            <JoinedCard key={j.id} j={j} index={i} />
          ))}
        </div>
      )}
    </>
  );
}

function JoinedCard({ j, index }: { j: Joined; index: number }) {
  const o = j.data;
  const p = progress(j.kit);
  const next = nextDate(j.kit.dates, o.deadline);
  const left = next ? daysLeft(next.date) : null;
  return (
    <Link
      href={`/joined/${j.id}`}
      transitionTypes={["nav-forward"]}
      style={{ "--i": Math.min(index, 10) } as React.CSSProperties}
      className="press-soft settle flex gap-4 rounded-card border border-border bg-card p-5 transition-transform hover:border-foreground/25"
    >
      <OrgLogo src={o.logo} name={o.org} className="size-12 rounded-xl" />
      <span className="min-w-0 flex-1">
        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">{KIND_LABEL[o.kind]}</span>
        <span className="mt-1.5 line-clamp-2 block text-[16px] font-bold leading-snug">{o.title}</span>
        <span className="block truncate text-[13px] text-muted-foreground">{o.org}</span>
        <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-muted-foreground">
          <span>{p.total ? `${p.done} of ${p.total} requirements done` : j.kit.readAt ? "No requirements yet" : "Brief not read yet"}</span>
          <span className="flex items-center gap-1">
            <Users className="size-3" /> {j.kit.members.length + 1}
          </span>
          {next && left !== null && left >= 0 && (
            <span className={cn("flex items-center gap-1", left <= 3 && "text-destructive")}>
              <Clock className="size-3" /> {next.label}: {left === 0 ? "today" : `${left} days`}
            </span>
          )}
        </span>
      </span>
      <span className="flex flex-col items-end justify-between">
        <ProofRing done={p.done} total={p.total} size={48} />
        <ArrowRight className="size-4 text-muted-foreground" />
      </span>
    </Link>
  );
}
