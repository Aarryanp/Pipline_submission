import type { Metadata } from "next";
import { getProfile, getProfileStats } from "@/lib/data";
import { Loading } from "@/components/loading";
import { Reveal, Screen } from "@/components/screen";
import { PageHeader } from "@/components/page-header";
import { SampleNote } from "@/components/sample-note";
import { ProfileShell } from "@/components/profile-tabs";
import { ProfileForm } from "./profile-form";
import { FillFromResume } from "./fill-from-resume";

export const metadata: Metadata = { title: "Profile · Pipline" };

// Profile, like a LinkedIn page: header with your photo, About, What you're
// looking for and Projects. Your resume has its own tab (no second link
// here, 6 Dec). Tabs at the top switch between Profile, Resume and Settings.
export default function ProfilePage() {
  return (
    <Screen>
      <PageHeader title="Profile" tabbed description="What businesses see about you." />
      <ProfileShell active="profile">
        <div className="max-w-3xl">
          <Reveal fallback={<Loading rows={3} />}>
            <ProfileLoader />
          </Reveal>
        </div>
      </ProfileShell>
    </Screen>
  );
}

async function ProfileLoader() {
  const [{ student, portfolio, sample }, { stats }] = await Promise.all([getProfile(), getProfileStats()]);
  const hasResume = Boolean(student.resume && typeof student.resume === "object" && Object.keys(student.resume).length);
  // "Fill this from your resume" sits at the top only while the Profile is
  // still empty and was never filled from the resume. Otherwise (6 Dec: once
  // you've used your resume it shouldn't be highlighted) it's a quiet
  // "Update from resume" button at the end, after Projects. Resumes uploaded
  // before 6 Dec have no "filled" note, so an About or a project counts too.
  const filled = Boolean((student.resume as { profileFilledAt?: string | null } | null)?.profileFilledAt) || Boolean(student.bio?.trim()) || portfolio.length > 0;
  return (
    <>
      {sample && <SampleNote signedIn={false}>A made-up profile.</SampleNote>}
      {!sample && hasResume && !filled && <FillFromResume />}
      {/* The key makes the form start fresh after an update from the resume. */}
      <ProfileForm key={[student.bio, student.city, student.goal, student.skill_types?.join(), ...portfolio.map((p) => p.id)].join("|")} student={student} portfolio={portfolio} readOnly={sample} stats={stats} />
      {!sample && hasResume && filled && <FillFromResume quiet />}
    </>
  );
}
