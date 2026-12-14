"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cleanResume } from "@/lib/resume";
import { fillProfileFromResume } from "@/lib/profile-from-resume";

export type SaveState = { ok: boolean; message: string } | null;

const text = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
};

// Saves the Profile screen: the student row and their
// past projects. Projects are replaced as a set each time (simplest for 3–6 items).
export async function saveProfile(_prev: SaveState, form: FormData): Promise<SaveState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in to save your profile." };
  const userId = data.user.id;

  const name = text(form.get("name"));
  if (!name) return { ok: false, message: "Add your name." };

  // One or more goals, saved together as "freelance,internship".
  const goals = [...new Set(form.getAll("goal").flatMap((g) => String(g).split(",")).map((g) => g.trim()))].filter((g) => g === "internship" || g === "freelance" || g === "job");
  const row = {
    id: userId,
    name,
    bio: text(form.get("bio")),
    photo_url: text(form.get("photo_url")),
    year_or_grad: text(form.get("year_or_grad")),
    goal: goals.length ? goals.join(",") : null,
    skill_types: form.getAll("skill_types").map(String),
    city: text(form.get("city")),
    interests: [...new Set(form.getAll("interest").map((v) => String(v).trim()).filter(Boolean))].slice(0, 8),
  };
  let { error } = await supabase.from("students").upsert(row);
  // Databases set up before 2 Dec only allow one goal: keep the first one there.
  if (error && /goal_check/.test(error.message)) ({ error } = await supabase.from("students").upsert({ ...row, goal: goals[0] ?? null }));
  // Databases set up before 3 Dec have no interests column yet: save the rest.
  if (error && /interests/.test(error.message)) {
    const { interests: _skip, ...rest } = row;
    void _skip;
    ({ error } = await supabase.from("students").upsert(rest));
  }
  if (error) return { ok: false, message: error.message };

  const titles = form.getAll("item_title").map(String);
  const items = titles
    .map((title, i) => ({
      student_id: userId,
      title: title.trim(),
      skill_tag: text(form.getAll("item_skill")[i]),
      link: text(form.getAll("item_link")[i]),
      github_url: text(form.getAll("item_github")[i]),
      one_line: text(form.getAll("item_line")[i]),
    }))
    .filter((it) => it.title);

  const del = await supabase.from("portfolio_items").delete().eq("student_id", userId);
  if (del.error) return { ok: false, message: del.error.message };
  if (items.length) {
    let ins = await supabase.from("portfolio_items").insert(items);
    // Databases set up before 5 Dec have no github_url column yet: save the rest.
    if (ins.error && /github_url/.test(ins.error.message)) ins = await supabase.from("portfolio_items").insert(items.map(({ github_url: _g, ...rest }) => (void _g, rest)));
    if (ins.error) return { ok: false, message: ins.error.message };
  }

  revalidatePath("/profile");
  revalidatePath("/home");
  revalidatePath("/opportunities");
  return { ok: true, message: "Profile saved." };
}

// Profile > "Update from my resume": fills the Profile from the saved
// resume (About, city, what you're looking for and offer, projects), the
// same as uploading a new PDF does. See lib/profile-from-resume.ts.
export async function fillFromMyResume(): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in first." };
  const { data: row } = await supabase.from("students").select("resume").eq("id", data.user.id).maybeSingle();
  const resume = cleanResume(row?.resume ?? {});
  if (!resume.summary && !resume.projects.length && !resume.skills.length) return { ok: false, message: "Your resume is empty. Upload one in Resume first." };
  const changed = await fillProfileFromResume(supabase, data.user.id, resume);
  // Mark it done, so the "Update from resume" bar doesn't come back.
  await supabase.from("students").update({ resume: { ...resume, profileFilledAt: new Date().toISOString() } }).eq("id", data.user.id);
  revalidatePath("/profile");
  revalidatePath("/home");
  revalidatePath("/opportunities");
  return { ok: true, message: changed.length ? `Updated: ${changed.join(", ")}.` : "Your Profile already matches your resume." };
}

// Resume editor: change just your name (it's printed at the top of the
// resume and shown on your company pages).
export async function saveName(name: string): Promise<{ ok: boolean; message: string }> {
  const clean = name.trim().slice(0, 80);
  if (!clean) return { ok: false, message: "Add your name." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in to save your name." };
  const { error } = await supabase.from("students").update({ name: clean }).eq("id", data.user.id);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/profile");
  revalidatePath("/profile/resume");
  return { ok: true, message: "Name saved." };
}
