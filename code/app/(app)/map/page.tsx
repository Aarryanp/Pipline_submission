import type { Metadata } from "next";
import { getLeads, getMyPitches } from "@/lib/data";
import { pinsFor, samplePins } from "@/lib/maps-pins";
import { BusinessMap, type MapCard } from "@/components/business-map";
import { Loading } from "@/components/loading";
import { Reveal } from "@/components/screen";

export const metadata: Metadata = { title: "Map · Pipline" };

// Map (6 Dec, Aarryan): its own full screen, opened from the Map button in
// Clients. Every business you're reaching out to is a pin; a row of cards at
// the bottom slides between them, each with that business's email, and the
// map follows the card you're on.
export default function MapPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  return (
    <Reveal fallback={<Loading />}>
      <MapScreen searchParams={searchParams} />
    </Reveal>
  );
}

async function MapScreen({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const [{ leads, sample }, pitches, p] = await Promise.all([getLeads(), getMyPitches(), searchParams]);
  const maps = sample ? samplePins(leads) : await pinsFor(leads);
  const cards: MapCard[] = leads.map((l) => {
    const pitch = l.pitchId ? pitches[l.pitchId]?.pitch : undefined;
    return {
      lead: l,
      subject: pitch?.emailSubject ?? null,
      body: pitch?.emailBody ?? null,
      to: pitch?.contact?.name ?? pitch?.contact?.email ?? null,
      phone: maps.phones[l.key] ?? null,
    };
  });
  return <BusinessMap cards={cards} pins={maps.pins} mapsKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || undefined} sample={sample} initialId={p.id} />;
}
