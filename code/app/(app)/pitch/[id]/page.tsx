import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientsBack } from "@/components/clients-back";
import { getPitch } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { gmailConnection } from "@/lib/gmail";
import { LoadingDetail } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { SampleNote } from "@/components/sample-note";
import { PitchReview } from "./review";
import { savedFrames } from "@/lib/pagespeed";

export const metadata: Metadata = { title: "Pitch review · Pipline" };

// Screen 5: Pitch review, full page (the Clients inbox shows the same thing on
// its right side). Laptop: the proof on the left and the email draft on the
// right, staying in view. Phone: the email comes first, the proof under it.
export default function PitchPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Screen>
      <ClientsBack />
      <Reveal fallback={<LoadingDetail />}>
        <Review params={params} />
      </Reveal>
    </Screen>
  );
}

async function Review({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { pitch, sample } = await getPitch(id);
  if (!pitch) notFound();
  const [user, frames] = await Promise.all([getSessionUser(), sample ? null : savedFrames(pitch.company.website)]);
  const signedIn = Boolean(user);
  const gmail = user && !sample ? await gmailConnection(user.id).catch(() => null) : null;
  return (
    <>
      {sample && <SampleNote signedIn={signedIn}>A made-up business. Approving here sends nothing.</SampleNote>}
      <PitchReview pitch={pitch} sample={sample} frames={frames} gmail={Boolean(gmail)} />
    </>
  );
}
