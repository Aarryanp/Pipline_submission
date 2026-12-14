import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getJoinedOne } from "@/lib/joined";
import { getViewer } from "@/lib/data";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { SampleNote } from "@/components/sample-note";
import { KitBoard } from "./kit-board";

export const metadata: Metadata = { title: "Joined · Pipline" };
// Reading a brief or checking a submission can take a minute or two
// (Olostep reads the pages, then Gemini reads the text).
export const maxDuration = 180;

// One joined hackathon or competition: its dashboard (Brief2Proof).
export default function JoinedEventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Screen>
      <Link href="/joined" transitionTypes={["nav-back"]} className="press mb-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card pr-4 pl-3 text-sm font-semibold shadow-sm">
        <ArrowLeft className="size-4" /> Joined
      </Link>
      <Reveal fallback={<Loading rows={4} />}>
        <Event params={params} />
      </Reveal>
    </Screen>
  );
}

async function Event({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [{ item, sample }, viewer] = await Promise.all([getJoinedOne(id), getViewer()]);
  if (!item) notFound();
  return (
    <>
      {sample && <SampleNote signedIn={Boolean(viewer)}>A made-up hackathon, team and submission. Changes here aren&apos;t saved.</SampleNote>}
      <KitBoard key={item.updated_at} item={item} sample={sample} you={viewer?.student?.name?.split(" ")[0] ?? "You"} />
    </>
  );
}
