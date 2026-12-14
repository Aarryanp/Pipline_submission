import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getMatchProfile, getTracked } from "@/lib/data";
import { opportunityBoard } from "@/lib/agent/opportunities";
import { UNSTOP_KINDS, type UnstopKind } from "@/lib/unstop";
import { listingIdFromParam } from "@/lib/more-sources";
import { scoreOpportunity } from "@/lib/match";
import { LoadingOpportunities } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { OpportunitiesSections } from "@/components/opportunities-tabs";
import { OppBrowser, type BoardData } from "@/components/opportunity/opp-browser";
import { OppSearch, SearchBox } from "@/components/opportunity/opp-search";

export const metadata: Metadata = { title: "Opportunities · Pipline" };

// Opportunities: internships, jobs, hackathons and competitions from Unstop
// (read through Olostep), ranked for this student. All tabs load together, so
// switching tabs or opening one is instant. Laptop: list and detail side by
// side. Phone: the list, and the open opportunity fills the screen.
type Params = { k?: string; q?: string; o?: string };

export default function OpportunitiesPage({ searchParams }: { searchParams: Promise<Params> }) {
  // The title, the search and the pills show at once; only the list waits
  // for the listings.
  return (
    <Screen>
      <PageHeader
        title="Opportunities"
        description="Internships, jobs, hackathons and competitions from Unstop, Internshala, Wellfound, Devfolio and NCS, ranked for your skills."
        actions={
          <div className="w-full sm:w-[380px]">
            <Suspense fallback={<SearchBox />}>
              <OppSearch />
            </Suspense>
          </div>
        }
      />
      <OpportunitiesSections
        active="browse"
        counts={{
          applications: (
            <Suspense fallback={null}>
              <SavedCount />
            </Suspense>
          ),
        }}
      />

      <Reveal fallback={<LoadingOpportunities />}>
        <Feed searchParams={searchParams} />
      </Reveal>
    </Screen>
  );
}

// How many opportunities you've saved, on the My applications button.
async function SavedCount() {
  await connection();
  const tracked = await getTracked();
  const n = tracked.sample ? 0 : tracked.items.length;
  return n ? <span className="rounded-full bg-foreground px-1.5 text-xs leading-5 text-background tabular-nums">{n}</span> : null;
}

async function Feed({ searchParams }: { searchParams: Promise<Params> }) {
  await connection(); // listings and "days left" are live, never prerendered
  const p = await searchParams;
  const q = (p.q ?? "").trim().slice(0, 60);
  const tab = (UNSTOP_KINDS.some((k) => k.value === p.k) ? p.k : "for-you") as UnstopKind | "for-you";
  // The listings start as soon as the profile is known; saved ones load alongside.
  const trackedP = getTracked();
  const { student, example: exampleStudent, signedIn } = await getMatchProfile();
  const [board, tracked] = await Promise.all([opportunityBoard(student, q, !signedIn), trackedP]);
  const example = board.forYou.example;

  const noteFor = (n: number, label: string) =>
    example ? "Example listings from Unstop. Live ones load once Olostep is switched on." : `${n.toLocaleString("en-IN")} open ${label}${q ? ` for “${q}”` : ""}, best fits first.`;
  const data: BoardData = {
    pending: board.forYou.pending,
    updated: example
      ? undefined
      : { "for-you": board.forYou.updatedAt ?? null, ...Object.fromEntries(UNSTOP_KINDS.map((k) => [k.value, board.byKind[k.value].updatedAt ?? null])) } as BoardData["updated"],
    forYou: board.forYou.matches,
    byKind: Object.fromEntries(UNSTOP_KINDS.map((k) => [k.value, board.byKind[k.value].matches])) as BoardData["byKind"],
    notes: {
      "for-you": example
        ? "Example listings from Unstop. Live ones load once Olostep is switched on."
        : q
          ? `Best fits for “${q}” across Unstop, Internshala, Wellfound, Devfolio and NCS.`
          : exampleStudent
            ? "Example picks for a student who builds websites. Add your skills in Profile to get your own."
            : `Picked for your skills and interests${board.forYou.searched.filter(Boolean).length ? `: ${board.forYou.searched.filter(Boolean).join(", ")}` : ""}.`,
      internships: noteFor(board.byKind.internships.total, "internships"),
      jobs: noteFor(board.byKind.jobs.total, "jobs"),
      hackathons: noteFor(board.byKind.hackathons.total, "hackathons"),
      competitions: noteFor(board.byKind.competitions.total, "competitions"),
    },
  };
  const tracks = Object.fromEntries(tracked.sample ? [] : tracked.items.map((t) => [t.ref, t.status]));

  const joined = Object.fromEntries(tracked.sample ? [] : tracked.items.filter((t) => t.joined).map((t) => [t.ref, t.id]));

  // A listing opened from My applications may not be in today's list (or
  // not in this tab), so the saved copy goes along and opens anyway (8 Dec).
  const openId = p.o ? listingIdFromParam(p.o) : null;
  const inLists = openId && [data.forYou, ...Object.values(data.byKind)].some((l) => l.some((m) => m.opportunity.id === openId));
  const savedCopy = openId && !inLists ? tracked.items.find((t) => t.ref === openId) : undefined;
  data.extra = savedCopy ? [scoreOpportunity(savedCopy.data, student)] : [];
  data.city = student.city ?? null;

  // The key starts a fresh browser for each new link, so a tap in My
  // applications opens that listing, not the one you looked at before.
  return <OppBrowser key={`${tab}|${openId ?? ""}|${q}`} data={data} initialTab={tab} initialId={openId} tracked={tracks} joined={joined} signedIn={signedIn} />;
}
