import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { SampleNote } from "@/components/sample-note";
import { loadResume } from "../load";
import { ResumeEditor } from "../resume-editor";

export const metadata: Metadata = { title: "Edit resume · Pipline" };

// Profile > Resume > Edit: the whole resume on one page, every line editable.
export default function EditResumePage() {
  return (
    <Screen>
      <Link href="/profile/resume" className="press-soft -ml-1 mb-3 inline-flex items-center gap-1.5 rounded-full px-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Resume
      </Link>
      <PageHeader title="Edit resume" description="Changes save on their own." />
      <Reveal fallback={<Loading rows={6} />}>
        <EditLoader />
      </Reveal>
    </Screen>
  );
}

async function EditLoader() {
  const { start, name, sample } = await loadResume();
  return (
    <>
      {sample && <SampleNote signedIn={false}>A made-up resume. Your changes aren&apos;t saved.</SampleNote>}
      <ResumeEditor initial={start} name={name} signedIn={!sample} />
    </>
  );
}
