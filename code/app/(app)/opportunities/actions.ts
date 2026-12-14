"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Opportunity } from "@/lib/unstop";
import { isListingId, sourceOf } from "@/lib/more-sources";
import type { TrackStatus } from "@/lib/types";
import { readCache, writeCache } from "@/lib/agent/cache";
import { olostepLive } from "@/lib/agent/settings";
import { checkCompany, checkKey, type CompanyCheck } from "@/lib/company-check";
import { sampleChecks } from "@/lib/sample-company-checks";
import { NOT_FOR_ME_REASONS, type NotForMeReason } from "@/lib/match";
import { saveNotForMe } from "@/lib/not-for-me-server";

const STATUSES: TrackStatus[] = ["saved", "applied", "interview", "offer", "closed"];

export type TrackResult = { ok: boolean; message?: string };

// Save an opportunity (or mark it applied). Saving again only changes the status.
export async function trackOpportunity(o: Opportunity, status: TrackStatus = "saved"): Promise<TrackResult> {
  if (!STATUSES.includes(status) || !isListingId(o?.id)) return { ok: false, message: "Something's off with that listing." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in to save opportunities." };
  const { error } = await supabase
    .from("tracked_items")
    .upsert({ student_id: data.user.id, source: sourceOf(o), ref: o.id, status, data: o, updated_at: new Date().toISOString() }, { onConflict: "student_id,ref" });
  if (error) return { ok: false, message: /tracked_items/.test(error.message) ? "Saving needs one database update first (opportunity-hub.sql)." : error.message };
  revalidatePath("/tracker");
  revalidatePath("/home");
  return { ok: true };
}

export async function setTrackStatus(id: string, status: TrackStatus): Promise<TrackResult> {
  if (!STATUSES.includes(status)) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("tracked_items").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/tracker");
  revalidatePath("/home");
  return { ok: true };
}

export async function untrack(ref: string): Promise<TrackResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false };
  const { error } = await supabase.from("tracked_items").delete().eq("student_id", data.user.id).eq("ref", ref);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/tracker");
  revalidatePath("/home");
  return { ok: true };
}

// "Check this company" (Olostep Answers). Anyone sees a saved check; a new
// check costs 20 Olostep credits, so it needs a signed-in student and
// OLOSTEP_LIVE=on. One check per company, shared for 30 days.
export async function checkCompanyAction(org: string, role: string): Promise<{ check: CompanyCheck | null; message?: string }> {
  org = String(org ?? "").trim().slice(0, 120);
  role = String(role ?? "").trim().slice(0, 160);
  if (!org) return { check: null, message: "No company name on this listing." };
  const cache = {
    async get(key: string) {
      try {
        const hit = await readCache<CompanyCheck>(key);
        return hit?.ok ? hit.data : null;
      } catch {
        return null;
      }
    },
    async set(key: string, value: unknown) {
      try {
        await writeCache(key, "olostep", true, value);
      } catch {
        // no database: the answer is still shown, just not saved
      }
    },
  };
  const saved = await cache.get(checkKey(org));
  if (saved) return { check: saved };
  const example = sampleChecks[org.toLowerCase()];
  const supabase = await createClient().catch(() => null);
  const user = supabase ? (await supabase.auth.getUser().catch(() => null))?.data.user : null;
  if (!user) return example ? { check: example } : { check: null, message: "Sign in to check a company." };
  const apiKey = (olostepLive() && process.env.OLOSTEP_API_KEY) || null;
  if (!apiKey) return example ? { check: example } : { check: null, message: "Company checks are switched off right now (OLOSTEP_LIVE)." };
  try {
    // [Olostep] "Check this company" button -> Olostep Answers (lib/company-check.ts).
    return { check: await checkCompany(org, role, { apiKey, cache }) };
  } catch (e) {
    return { check: null, message: e instanceof Error ? `Olostep couldn't check it: ${e.message}` : "Olostep couldn't check it." };
  }
}

// "Write my application note" (7 Dec): a short note for this listing, from the
// student's resume. Only true things from the resume; skills they don't have
// are never claimed. Saved, so opening it again costs nothing.
export async function writeApplicationNote(o: Opportunity, fresh = false): Promise<{ ok: true; note: string } | { ok: false; message: string }> {
  if (!isListingId(o?.id)) return { ok: false, message: "Something's off with that listing." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in to write a note." };
  const key = `note:${data.user.id}:${o.id}`;
  if (!fresh) {
    const saved = await readCache<{ note: string }>(key).catch(() => null);
    if (saved?.ok && saved.data.note) return { ok: true, note: saved.data.note };
  }
  const { data: student } = await supabase.from("students").select("name, bio, city, year_or_grad, skill_types, resume").eq("id", data.user.id).maybeSingle();
  if (!student) return { ok: false, message: "Finish setting up your profile first." };
  const { cleanResume, projectsFor } = await import("@/lib/resume");
  const { askJson, hasAI } = await import("@/lib/gemini");
  const { skillFit } = await import("@/lib/match");
  if (!hasAI()) return { ok: false, message: "Writing notes is switched off right now (no AI key is set)." };
  const r = cleanResume(student.resume);
  const fit = skillFit(o, { skills: student.skill_types ?? [], goals: [], interests: [], city: null, year: null, priority: r.skills.map((s) => s.name), projects: projectsFor(r) });
  const resumeText = [
    r.headline && `Headline: ${r.headline}`,
    r.summary && `Summary: ${r.summary}`,
    r.skills.length && `Skills: ${r.skills.map((s) => s.name).join(", ")}`,
    ...r.experience.map((e) => `Experience: ${e.role} at ${e.org} (${e.dates}). ${e.points.join(" ")}`),
    ...r.projects.map((p) => `Project: ${p.name}. ${p.points.join(" ")}`),
    ...r.education.map((e) => `Education: ${e.degree}, ${e.school} (${e.dates})`),
    ...r.achievements.map((a) => `Achievement: ${a}`),
  ].filter(Boolean).join("\n");
  const prompt = `Write a short application note from a student for this listing. It goes in the "why should we pick you" box or as a short cover message.

THE LISTING: ${o.title} at ${o.org} (${o.kind}).
Skills it asks for: ${o.skills.join(", ") || "not listed"}
About it: ${o.summary.slice(0, 1500)}

THE STUDENT: ${student.name}${student.year_or_grad ? `, ${student.year_or_grad}` : ""}${student.city ? `, ${student.city}` : ""}. ${student.bio ?? ""}
${resumeText || "No resume details yet."}

Skills it asks for that the student HAS: ${fit.have.join(", ") || "none matched"}
Skills it asks for that the student does NOT have: ${fit.missing.join(", ") || "none"}

RULES
- 90 to 140 words. First person. Plain, warm, specific. Sound like a real student, not a template.
- Open with why this listing, in one sentence, using one real detail from "About it".
- Then one or two real things from the resume that fit what it asks for (a project, a result, a skill). Never invent anything that isn't above.
- Never claim a skill from the "does NOT have" list. If one matters, you may say the student is learning it only if the resume says so; otherwise leave it out.
- End with one short line on what they'd like to do next (for example a call or a task).
- No greeting line and no sign-off. No bullets, no bold, no emojis.
- Never use: "I am writing to", "esteemed", "leverage", "elevate", "seamless", "passionate about", "I hope this finds you well".

Answer as JSON with "note".`;
  try {
    const out = await askJson<{ note?: string }>(prompt, { type: "OBJECT", properties: { note: { type: "STRING" } }, required: ["note"] }, { temperature: 0.6, timeoutMs: 40_000 });
    const note = (out.note ?? "").replace(/\*\*/g, "").trim();
    if (!note) return { ok: false, message: "The note came back empty. Try again." };
    await writeCache(key, "gemini", true, { note });
    return { ok: true, note };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Couldn't write the note right now." };
  }
}

// "Not for me" (7 Dec): hides the listing and moves similar ones down, by the
// reason the student picked. Undo puts it back.
export async function markNotForMe(o: Opportunity, reason: NotForMeReason): Promise<TrackResult> {
  if (!isListingId(o?.id) || !NOT_FOR_ME_REASONS.some((r) => r.key === reason)) return { ok: false, message: "Something's off with that listing." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in first." };
  await saveNotForMe(data.user.id, { id: o.id, reason, title: o.title.slice(0, 120), org: o.org.slice(0, 80), places: o.places.slice(0, 3) });
  revalidatePath("/opportunities");
  revalidatePath("/home");
  return { ok: true };
}

export async function undoNotForMe(id: string): Promise<TrackResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in first." };
  await saveNotForMe(data.user.id, null, id);
  revalidatePath("/opportunities");
  revalidatePath("/home");
  return { ok: true };
}
