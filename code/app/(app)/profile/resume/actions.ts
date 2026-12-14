"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { getMatchProfile } from "@/lib/data";
import { opportunityBoard } from "@/lib/agent/opportunities";
import { fillProfileFromResume } from "@/lib/profile-from-resume";
import { askJson, hasAI } from "@/lib/gemini";
import { readPage } from "@/lib/olostep";
import { ACTION_WORDS, atsChecks, cleanResume, type Resume } from "@/lib/resume";

// report: how the ATS check looked before and after Improve with AI, and
// what still fails (so the screen never claims more than it did).
// profile: what the upload filled in on the Profile (About, City, projects…).
export type ResumeResult = { ok: boolean; message: string; resume?: Resume; report?: { before: number; after: number; total: number; still: string[] }; profile?: string[] };

// Save the resume into the student's profile row. The editor calls this on
// its own a moment after each change (there's no Save button). Opportunities
// and Home re-rank with the new skill order straight away.
// skillsChanged: the skills or wanted roles changed (an upload, usually), so
// Opportunities starts reading listings for the new search words right
// after the save, before the student even opens that tab.
// fromUpload: the resume was just read from a PDF, so the Profile is filled
// from it too (only what's missing; see lib/profile-from-resume.ts).
export async function saveResume(input: Resume, skillsChanged = false, fromUpload = false): Promise<ResumeResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to save your resume." };
  const supabase = await createClient();
  const now = new Date().toISOString();
  // An upload also fills the Profile (below), so mark that as done.
  const resume = { ...cleanResume(input), updatedAt: now, ...(fromUpload ? { profileFilledAt: now } : {}) };
  const { data: row, error } = await supabase.from("students").update({ resume }).eq("id", user.id).select("id").maybeSingle();
  if (error) return { ok: false, message: /resume/.test(error.message) ? "Saving needs one database update first (resume.sql)." : error.message };
  if (!row) {
    // No profile row yet (setup was left before the end): make one now, so
    // the first upload saves instead of failing. The name comes from the
    // sign-in (Google gives the full name); it can be changed in Profile.
    const { data: auth } = await supabase.auth.getClaims();
    const meta = (auth?.claims?.user_metadata ?? {}) as { full_name?: string; name?: string };
    const name = (meta.full_name || meta.name || user.email?.split("@")[0] || "Student").slice(0, 80);
    const { error: insertError } = await supabase.from("students").insert({ id: user.id, name, resume });
    // 23505: the row appeared meanwhile (two saves at once), so save into it.
    if (insertError?.code === "23505") {
      const again = await supabase.from("students").update({ resume }).eq("id", user.id);
      if (again.error) return { ok: false, message: again.error.message };
    } else if (insertError) return { ok: false, message: insertError.message };
  }
  const profile = fromUpload ? await fillProfileFromResume(supabase, user.id, resume).catch(() => []) : undefined;
  revalidatePath("/profile");
  revalidatePath("/profile/resume");
  revalidatePath("/opportunities");
  revalidatePath("/home");
  if (skillsChanged)
    after(async () => {
      const { student, example, signedIn } = await getMatchProfile();
      // Only pages not read before cost Olostep credits; the rest come from the cache.
      if (signedIn && !example) await opportunityBoard(student, "", false).catch((e) => console.error("Opportunities refresh after resume save failed:", e));
    });
  return { ok: true, message: "Saved. Opportunities now use these skills.", resume, profile };
}

// Add skills to the resume (8 Dec, his ask): from Pip's "I know it" button
// or when you tell Pip you know a skill. Skills already there are skipped;
// new ones go in as "good". The resume's skills are what matching uses.
export async function addResumeSkills(names: string[]): Promise<{ ok: boolean; message: string; added: string[] }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to add skills.", added: [] };
  const want = [...new Set(names.map((n) => n.replace(/\s+/g, " ").trim()).filter((n) => n && n.length <= 40))].slice(0, 6);
  if (!want.length) return { ok: false, message: "Which skill should I add?", added: [] };
  const supabase = await createClient();
  const { data } = await supabase.from("students").select("resume").eq("id", user.id).maybeSingle();
  const resume = cleanResume(data?.resume);
  const have = new Set(resume.skills.map((s) => s.name.toLowerCase()));
  const added = want.filter((n) => !have.has(n.toLowerCase()));
  if (!added.length) return { ok: true, message: `${want.join(" and ")} ${want.length === 1 ? "is" : "are"} already on your resume.`, added };
  const r = await saveResume({ ...resume, skills: [...resume.skills, ...added.map((name) => ({ name, level: "good" as const }))] }, true);
  return r.ok ? { ok: true, message: `Added ${added.join(" and ")} to your resume.`, added } : { ok: false, message: r.message, added: [] };
}

// "Improve with AI": Olostep reads the student's own links (portfolio,
// GitHub), then Gemini rewrites the summary and points in ATS style and
// suggests skills it saw on those pages. It never adds a number that isn't
// already in what the student wrote or on their pages.
export async function improveResume(input: Resume, name: string): Promise<ResumeResult> {
  if (!(await getSessionUser())) return { ok: false, message: "Sign in to improve your resume with AI." };
  if (!hasAI()) return { ok: false, message: "AI writing is switched off (no AI key is set)." };
  const resume = cleanResume(input);

  // Read up to two of their own pages (1 Olostep credit each, saved after).
  const pages: string[] = [];
  let note = "";
  for (const link of resume.links.filter((l) => /^https?:\/\//.test(l) && !/linkedin\.com/i.test(l)).slice(0, 2)) {
    // [Olostep] Reads the student's portfolio/GitHub link from their resume.
    const page = await readPage(link);
    if (page.status === "read") pages.push(`PAGE ${link}:\n${page.markdown.slice(0, 6000)}`);
    else if (page.status === "not_read") note = " Your links weren't read: live Olostep reads are off.";
  }

  const source = JSON.stringify(resume) + "\n" + pages.join("\n\n");
  // The ATS checks that fail now, told to the AI one by one, so it fixes
  // those (where the facts allow) instead of only polishing the wording.
  const before = atsChecks(resume, name);
  const failing = before.filter((c) => !c.ok);
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
  const badPoints = [...resume.experience.flatMap((e) => e.points), ...resume.projects.flatMap((p) => p.points)].filter((p) => !new RegExp(`^(${ACTION_WORDS.join("|")})\\b`, "i").test(p) || words(p) > 30);
  type Out = { headline: string; summary: string; extra_skills: string[]; experience: { index: number; points: string[] }[]; projects: { index: number; points: string[] }[]; new_projects: { name: string; link: string; points: string[] }[] };
  let out: Out;
  try {
    out = await askJson<Out>(
      `You improve a student's resume so applicant-tracking software (ATS) and recruiters read it well.
Student: ${name || "the student"}.
Their resume as JSON:
${JSON.stringify(resume)}

${pages.length ? `Their own pages, read by Olostep:\n${pages.join("\n\n")}` : "No pages were read."}

The ATS check fails on these right now. Fix each one you can with facts from above:
${failing.length ? failing.map((c) => `- ${c.label}${c.tip ? ` (${c.tip})` : ""}`).join("\n") : "- Nothing fails. Just make the wording sharper."}
${badPoints.length ? `These points must be rewritten (wrong first word or too long):\n${badPoints.map((p) => `- ${p}`).join("\n")}` : ""}

Rules:
- Use only facts in the resume or the pages. Never invent employers, dates, tools or numbers.
- Every point's FIRST word must be one of these (capitalised): ${ACTION_WORDS.slice(0, 80).join(", ")}. Under 25 words, and name the tools used.
- Return points for EVERY experience and project item, even ones that are already fine.
- Keep a number only if that exact number already appears above.
- headline: under 8 words, e.g. "Frontend developer and UI designer".
- summary: 30–60 words (count them), first person without "I", says what they build and what role they want next.
- extra_skills: up to 6 specific skills (tools, languages) seen in the pages or points but missing from the skills list.
- experience / projects: rewritten points for each item, by its index in the lists above.
- new_projects: up to 2 projects found on their pages that aren't listed yet (name, link, 1–2 points).`,
      {
        type: "OBJECT",
        properties: {
          headline: { type: "STRING" },
          summary: { type: "STRING" },
          extra_skills: { type: "ARRAY", items: { type: "STRING" } },
          experience: { type: "ARRAY", items: { type: "OBJECT", properties: { index: { type: "INTEGER" }, points: { type: "ARRAY", items: { type: "STRING" } } }, required: ["index", "points"] } },
          projects: { type: "ARRAY", items: { type: "OBJECT", properties: { index: { type: "INTEGER" }, points: { type: "ARRAY", items: { type: "STRING" } } }, required: ["index", "points"] } },
          new_projects: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, link: { type: "STRING" }, points: { type: "ARRAY", items: { type: "STRING" } } }, required: ["name", "points"] } },
        },
        required: ["headline", "summary", "extra_skills", "experience", "projects", "new_projects"],
      },
      { temperature: 0.3 },
    );
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "AI couldn't help right now." };
  }

  // Real numbers come from the student, never the model: drop any point
  // whose numbers don't appear in what we gave it.
  const numbersOk = (p: string) => (p.match(/\d[\d,.]*/g) ?? []).every((n) => source.includes(n));
  const better = (old: string[], next: string[] | undefined) => {
    const good = (next ?? []).map((p) => p.trim()).filter((p) => p && numbersOk(p)).slice(0, 4);
    return good.length ? good : old;
  };
  const next: Resume = {
    ...resume,
    headline: out.headline?.trim() && numbersOk(out.headline) ? out.headline.trim().slice(0, 120) : resume.headline,
    summary: out.summary?.trim() && numbersOk(out.summary) ? out.summary.trim().slice(0, 700) : resume.summary,
    experience: resume.experience.map((e, i) => ({ ...e, points: better(e.points, out.experience?.find((x) => x.index === i)?.points) })),
    projects: [
      ...resume.projects.map((p, i) => ({ ...p, points: better(p.points, out.projects?.find((x) => x.index === i)?.points) })),
      ...(out.new_projects ?? []).filter((p) => p.name && !resume.projects.some((q) => q.name.toLowerCase() === p.name.toLowerCase())).slice(0, 2).map((p) => ({ name: p.name, link: p.link ?? "", points: better([], p.points) })),
    ].slice(0, 5),
    skills: [
      ...resume.skills,
      ...(out.extra_skills ?? []).filter((s) => s && !resume.skills.some((k) => k.name.toLowerCase() === s.toLowerCase())).slice(0, 6).map((name) => ({ name, level: "good" as const })),
    ].slice(0, 20),
  };
  // Check again, honestly: say what passes now and what still needs the
  // student (a phone number or a real measured number can't come from AI).
  const done = cleanResume(next);
  const after = atsChecks(done, name);
  const passBefore = before.filter((c) => c.ok).length;
  const passAfter = after.filter((c) => c.ok).length;
  const still = after.filter((c) => !c.ok).map((c) => c.label);
  const read = pages.length ? ` Olostep read ${pages.length} of your pages.` : "";
  const message =
    passAfter === after.length
      ? `All ${after.length} ATS checks pass now.${read}${note}`
      : `${passAfter} of ${after.length} ATS checks pass${passAfter > passBefore ? ` (was ${passBefore})` : ""}. Still to fix yourself: ${still.join("; ").toLowerCase()}.${read}${note}`;
  return { ok: true, message, resume: done, report: { before: passBefore, after: passAfter, total: after.length, still } };
}

