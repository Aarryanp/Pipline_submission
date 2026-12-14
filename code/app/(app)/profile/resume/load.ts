import { getProfile } from "@/lib/data";
import { cleanResume, resumeFromProfile } from "@/lib/resume";
import { professionLabel } from "@/lib/profile-options";
import { sampleResume } from "@/lib/sample-data";

// The resume both screens start from: the saved one, else one built from the
// profile, else (not signed in) the example.
export async function loadResume() {
  const { viewer, student, portfolio, sample } = await getProfile();
  const saved = student.resume ? cleanResume(student.resume) : null;
  const start =
    saved ??
    (sample
      ? cleanResume(sampleResume)
      : resumeFromProfile({
          name: student.name,
          bio: student.bio,
          city: student.city,
          year_or_grad: student.year_or_grad,
          skillLabels: student.skill_types.map(professionLabel),
          interests: student.interests ?? [],
          projects: portfolio,
          email: viewer?.email,
        }));
  return { start, name: student.name, fresh: !saved && !sample, sample };
}
