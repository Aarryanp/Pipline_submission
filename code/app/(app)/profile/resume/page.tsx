import type { Metadata } from "next";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { SampleNote } from "@/components/sample-note";
import { ProfileShell } from "@/components/profile-tabs";
import { loadResume } from "./load";
import { ResumeView } from "./resume-view";

export const metadata: Metadata = { title: "Resume · Pipline" };

// Profile > Resume: upload a PDF, see the resume as it reads, download it or
// improve it with AI. Edit opens the whole resume on its own page. The skill
// order also decides how Opportunities are matched.
export default function ResumePage() {
  return (
    <Screen>
      <PageHeader title="Resume" tabbed description="Upload your PDF, check how it reads, download it." />
      <ProfileShell active="resume">
        <Reveal fallback={<Loading rows={4} />}>
          <ResumeLoader />
        </Reveal>
      </ProfileShell>
    </Screen>
  );
}

async function ResumeLoader() {
  const { start, name, fresh, sample } = await loadResume();
  return (
    <>
      {sample && <SampleNote signedIn={false}>A made-up resume.</SampleNote>}
      {/* Keyed by the last save, so a new upload, an AI improvement or your
          edits show here even if the app kept the old screen alive. */}
      <ResumeView key={start.updatedAt ?? "new"} initial={start} name={name} fresh={fresh} signedIn={!sample} />
    </>
  );
}
