import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GraduationCap } from "lucide-react";
import { getTracked } from "@/lib/data";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { OpportunitiesSections } from "@/components/opportunities-tabs";
import { SampleNote } from "@/components/sample-note";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TRACK_COLUMNS, trackColumn } from "@/lib/opportunity-format";
import { TrackCard } from "./track-card";
import { PhoneStages } from "./phone-stages";

export const metadata: Metadata = { title: "My applications · Pipline" };

// My applications (Opportunities > My applications, at /tracker): every
// opportunity the student saved: Saved, Applied, Selected. Laptop:
// three bordered columns. Phone: stage chips and a list. Client pitches live in
// Clients, which has its own tab.
export default function TrackerPage() {
  return (
    <Screen>
      <PageHeader title="Opportunities" description="Internships, jobs, hackathons and competitions from Unstop, Internshala, Wellfound, Devfolio and NCS, ranked for your skills." />
      <OpportunitiesSections active="applications" />
      <Reveal fallback={<Loading rows={3} />}>
        <Board />
      </Reveal>
    </Screen>
  );
}

async function Board() {
  await connection();
  const { items, sample, signedIn, needsSetup } = await getTracked();
  const active = TRACK_COLUMNS.filter((c) => c.status !== "closed");
  const closed = items.filter((i) => i.status === "closed");

  return (
    <>
      {sample && <SampleNote signedIn={signedIn}>Real Unstop listings on a made-up board.</SampleNote>}
      {needsSetup && (
        <div className="mb-5 rounded-2xl bg-waiting-soft px-4 py-3 text-sm">
          <span className="font-bold">One database update needed.</span> Run opportunity-hub.sql in Supabase to start saving opportunities.
        </div>
      )}

      {items.length === 0 && !needsSetup ? (
        <div className="rounded-card border border-border bg-card p-10 text-center">
          <p className="text-lg font-bold">Nothing saved yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Save opportunities you like, and they land here.</p>
          <Link href="/opportunities" className={cn(buttonVariants(), "mt-4")}>
            <GraduationCap /> Browse opportunities
          </Link>
        </div>
      ) : (
        <>
        <div className="md:hidden">
          <PhoneStages items={items} readOnly={sample} />
        </div>
        <p className="mb-4 hidden text-sm text-muted-foreground md:block">Everything you saved, and where it stands. Press the button on a card when something changes.</p>
        <div className="hidden grid-cols-3 gap-4 pb-4 md:grid">
          {active.map((col) => {
            const cards = items.filter((i) => trackColumn(i.status) === col.status);
            return (
              <section key={col.status} className="flex min-w-0 flex-col self-start overflow-hidden rounded-card border border-border bg-card">
                <div className="border-b border-border px-4 py-3">
                  <h2 className="flex items-center gap-2 text-[15px] font-bold">
                    <span className={cn("size-2.5 rounded-full", col.dot)} />
                    {col.title}
                    <span className="ml-auto text-sm font-semibold text-muted-foreground tabular-nums">{cards.length}</span>
                  </h2>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{col.hint}</p>
                </div>
                <div className="flex min-h-28 flex-col gap-2 bg-muted/60 p-2">
                  {cards.length === 0 && <p className="px-2 py-4 text-xs text-muted-foreground">Nothing here yet</p>}
                  {cards.map((item, i) => (
                    <TrackCard key={item.id} item={item} index={i} readOnly={sample} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        </>
      )}

      {closed.length > 0 && (
        <details className="mt-4 rounded-card border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-bold">Closed ({closed.length})</summary>
          <div className="mt-3 grid gap-2.5 md:grid-cols-3">
            {closed.map((item, i) => (
              <TrackCard key={item.id} item={item} index={i} readOnly={sample} />
            ))}
          </div>
        </details>
      )}
    </>
  );
}
