import { askJson, hasAI, type GeminiTry } from "@/lib/gemini";
import { cleanResume, type Resume, type SkillLevel } from "@/lib/resume";

// Profile > Resume > "Upload your resume (PDF)": Gemini reads the PDF and
// fills in the resume. The PDF (base64) comes straight from the upload
// (app/api/resume/import/route.ts) and is not stored anywhere. Server only.
export async function readResumePdf(pdf: string, current: Resume, trace?: GeminiTry[]): Promise<{ ok: boolean; message: string; resume?: Resume }> {
  if (!hasAI()) return { ok: false, message: "Reading resumes is switched off (no AI key is set)." };

  type Out = {
    name: string;
    headline: string;
    wants: string[];
    email: string;
    phone: string;
    location: string;
    links: string[];
    summary: string;
    skills: string[];
    education: { school: string; degree: string; dates: string; detail: string }[];
    experience: { role: string; org: string; dates: string; points: string[] }[];
    projects: { name: string; link: string; points: string[] }[];
    achievements: string[];
  };
  const str = { type: "STRING" };
  const list = { type: "ARRAY", items: str };
  let out: Out;
  try {
    out = await askJson<Out>(
      `Read this resume PDF and copy its contents into the JSON shape.
Rules:
- Copy only what is written in the PDF. Never invent or guess anything. Leave a field empty if it isn't there.
- skills: every skill, tool or language listed, most important first (as the resume orders them), each as a short name like "React".
- experience and projects: keep each point close to the resume's own words, one point per bullet.
- dates: as written, e.g. "Jun 2025 – Aug 2025".
- links: portfolio, GitHub, LinkedIn or other web addresses in the resume.
- wants: roles the person says they're looking for, like "Frontend internship" or "ML engineer role". Empty if not written.
- name: the person's name. headline: a short title under the name, like "Frontend developer" or "Computer science student". Never put the name in headline; leave headline empty if there is no title.`,
      {
        type: "OBJECT",
        properties: {
          name: str,
          headline: str,
          wants: list,
          email: str,
          phone: str,
          location: str,
          links: list,
          summary: str,
          skills: list,
          education: { type: "ARRAY", items: { type: "OBJECT", properties: { school: str, degree: str, dates: str, detail: str }, required: ["school"] } },
          experience: { type: "ARRAY", items: { type: "OBJECT", properties: { role: str, org: str, dates: str, points: list }, required: ["role"] } },
          projects: { type: "ARRAY", items: { type: "OBJECT", properties: { name: str, link: str, points: list }, required: ["name"] } },
          achievements: list,
        },
        required: ["summary", "skills", "education", "experience", "projects"],
      },
      { temperature: 0.1, files: [{ mimeType: "application/pdf", data: pdf }], trace },
    );
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Couldn't read the resume right now." };
  }

  // Keep what the student already had where the PDF is silent; the PDF wins
  // where it has something. Skills from the PDF come first, in its order.
  const pick = (a: string | undefined, b: string) => (a && a.trim() ? a.trim() : b);
  const skills = [
    ...(out.skills ?? []).map((name, i) => ({ name, level: (i < 3 ? "top" : "good") as SkillLevel })),
    ...current.skills,
  ].filter((s, i, all) => s.name && all.findIndex((x) => x.name.toLowerCase() === s.name.toLowerCase()) === i);
  // The name sits above the resume already; a headline that only repeats it is dropped.
  const plain = (t: string | undefined) => (t ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (out.headline && plain(out.name) && plain(out.headline) === plain(out.name)) out.headline = "";
  const next: Resume = {
    ...current,
    headline: pick(out.headline, current.headline),
    email: pick(out.email, current.email),
    phone: pick(out.phone, current.phone),
    location: pick(out.location, current.location),
    links: out.links?.length ? out.links : current.links,
    wants: current.wants.length ? current.wants : (out.wants ?? []).slice(0, 4),
    summary: pick(out.summary, current.summary),
    skills,
    education: out.education?.length ? out.education.map((e) => ({ school: e.school ?? "", degree: e.degree ?? "", dates: e.dates ?? "", detail: e.detail ?? "" })) : current.education,
    experience: out.experience?.length ? out.experience.map((e) => ({ role: e.role ?? "", org: e.org ?? "", dates: e.dates ?? "", points: e.points ?? [] })) : current.experience,
    projects: out.projects?.length ? out.projects.map((p) => ({ name: p.name ?? "", link: p.link ?? "", points: p.points ?? [] })) : current.projects,
    achievements: out.achievements?.length ? out.achievements : current.achievements,
    importedAt: new Date().toISOString(),
  };
  return { ok: true, message: "Filled in from your resume. Check each part, then press Save.", resume: cleanResume(next) };
}
