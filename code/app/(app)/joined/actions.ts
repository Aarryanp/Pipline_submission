"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hasAI } from "@/lib/gemini";
import type { Opportunity } from "@/lib/unstop";
import { isListingId, SOURCE_LABEL, sourceOf } from "@/lib/more-sources";
import { MAX_BRIEF, newToken, safeLink, type BriefSource, type Evidence, type KitChange } from "@/lib/brief2proof";
import { checkSubmission, emptyKit, listingText, pdfText, readLinkText, readRequirements, readUnstopBrief } from "@/lib/brief2proof-server";
import { changeKit, getJoinedOne, saveKit, SAMPLE_ID } from "@/lib/joined";

export type ActionResult = { ok: boolean; message?: string; id?: string };

const refresh = (id?: string) => {
  revalidatePath("/joined");
  if (id) revalidatePath(`/joined/${id}`);
  revalidatePath("/tracker");
};

// "Join": marks the listing as applied and starts its Brief2Proof kit with
// the listing's own text. Reading the full brief happens next, on the
// event's screen, so the student sees it working.
export async function joinOpportunity(o: Opportunity): Promise<ActionResult> {
  if (!isListingId(o?.id) || !o.title) return { ok: false, message: "Something's off with that listing." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in to join." };

  const { data: existing } = await supabase.from("tracked_items").select("id, status, kit").eq("student_id", data.user.id).eq("ref", o.id).maybeSingle();
  if (existing?.kit) return { ok: true, id: existing.id };
  const kit = emptyKit([{ kind: sourceOf(o) === "unstop" ? "unstop" : "link", label: `${SOURCE_LABEL[sourceOf(o)]} listing`, url: o.url }], listingText(o));
  kit.readAt = ""; // not read yet: the event screen reads the brief
  const status = existing && existing.status !== "saved" ? existing.status : "applied";
  const { data: row, error } = await supabase
    .from("tracked_items")
    .upsert({ student_id: data.user.id, source: sourceOf(o), ref: o.id, status, data: o, kit, updated_at: new Date().toISOString() }, { onConflict: "student_id,ref" })
    .select("id")
    .single();
  if (error) return { ok: false, message: /kit|tracked_items/.test(error.message) ? "Joining needs one database update first (brief2proof.sql)." : error.message };
  refresh();
  return { ok: true, id: row.id };
}

// Reads the brief and pulls out the requirements. With no form: the Unstop
// listing (1 Olostep credit the first time, then saved). With a form: an
// extra rules link or PDF, added to what was read before.
export async function readBrief(id: string, form?: FormData): Promise<ActionResult> {
  if (id === SAMPLE_ID) return { ok: false, message: "This is the example. Join a real hackathon to read its brief." };
  const { item } = await getJoinedOne(id);
  if (!item) return { ok: false, message: "Couldn't find that event." };
  if (!hasAI()) return { ok: false, message: "Reading briefs is switched off right now (no AI key is set)." };
  const kit = { ...item.kit };
  let brief = kit.brief || listingText(item.data);
  const sources: BriefSource[] = [...kit.sources];
  let note: string | undefined;

  const file = form?.get("pdf");
  const link = String(form?.get("link") ?? "").trim();
  if (file instanceof File && file.size > 0) {
    const r = await pdfText(file);
    if (!r.ok) return { ok: false, message: r.message };
    brief = `${brief}\n\n=== ${file.name.slice(0, 60)} ===\n${r.text}`;
    sources.push({ kind: "pdf", label: file.name.slice(0, 60), url: null });
  } else if (link) {
    const url = safeLink(link);
    if (!url) return { ok: false, message: "That link doesn't look right." };
    const r = await readLinkText(url);
    if (!r.ok) return { ok: false, message: r.message };
    brief = `${brief}\n\n=== ${url} ===\n${r.text}`;
    sources.push({ kind: "link", label: new URL(url).hostname.replace(/^www\./, ""), url });
  } else if (!kit.readAt) {
    // Devfolio: the hackathon's own page holds the rules (1 credit, saved).
    const fromPage = sourceOf(item.data) === "devfolio" ? await readLinkText(item.data.url).catch(() => null) : null;
    const full = fromPage?.ok ? fromPage.text : await readUnstopBrief(item.data);
    if (full) brief = `${listingText(item.data)}\n\n${full}`;
    else note = "Only the short listing could be read. Add the rules page or brief PDF for a fuller list.";
  }

  try {
    const read = await readRequirements(item.data, brief.slice(0, MAX_BRIEF), kit.requirements);
    const saved = await saveKit(id, { ...kit, brief: brief.slice(0, MAX_BRIEF), sources, summary: read.summary || kit.summary, requirements: read.requirements, dates: read.dates.length ? read.dates : kit.dates, readAt: new Date().toISOString() });
    if (!saved.ok) return { ok: false, message: saved.message };
    refresh(id);
    if (!read.requirements.length) return { ok: true, message: "The brief didn't list clear requirements. Add the rules page or PDF, or add them yourself." };
    return { ok: true, message: note };
  } catch (e) {
    // Remember that we tried, so the screen doesn't keep trying on its own.
    if (!kit.readAt) await saveKit(id, { ...kit, brief, readAt: new Date().toISOString() });
    refresh(id);
    return { ok: false, message: e instanceof Error ? e.message : "Couldn't read the brief right now." };
  }
}

export async function updateKit(id: string, changes: KitChange[]): Promise<ActionResult> {
  if (id === SAMPLE_ID) return { ok: false, message: "This is the example, so changes aren't saved." };
  const r = await changeKit(id, changes);
  if (r.ok) refresh(id);
  return { ok: r.ok, message: r.message };
}

// The check: reads up to three links (Olostep, 1 credit each, saved) and/or
// one PDF (Gemini), then checks every requirement against them.
export async function runCheck(id: string, form: FormData): Promise<ActionResult> {
  if (id === SAMPLE_ID) return { ok: false, message: "This is the example. Join a real hackathon to check your own work." };
  const { item } = await getJoinedOne(id);
  if (!item) return { ok: false, message: "Couldn't find that event." };
  if (!item.kit.requirements.length) return { ok: false, message: "Add the requirements first." };
  if (!hasAI()) return { ok: false, message: "Checks are switched off right now (no AI key is set)." };

  const evidence: Evidence[] = [];
  const problems: string[] = [];
  const links = form.getAll("link").map((l) => String(l).trim()).filter(Boolean).slice(0, 3);
  for (const l of links) {
    const url = safeLink(l);
    if (!url) {
      problems.push(`“${l.slice(0, 40)}” doesn't look like a link.`);
      continue;
    }
    const r = await readLinkText(url);
    if (r.ok) evidence.push({ label: url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").slice(0, 60), url, text: r.text });
    else problems.push(`${new URL(url).hostname}: ${r.message}`);
  }
  const file = form.get("pdf");
  if (file instanceof File && file.size > 0) {
    const r = await pdfText(file);
    if (r.ok) evidence.push({ label: file.name.slice(0, 60), url: null, text: r.text });
    else problems.push(r.message);
  }
  if (!evidence.length) return { ok: false, message: problems[0] ?? "Add a link to your project or a PDF to check." };

  try {
    const check = await checkSubmission(item.kit.requirements, evidence);
    const saved = await saveKit(id, { ...item.kit, check });
    if (!saved.ok) return { ok: false, message: saved.message };
    refresh(id);
    return { ok: true, message: problems.length ? `Checked. Skipped: ${problems.join(" ")}` : undefined };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Couldn't run the check right now." };
  }
}

// A new private team link (the old one stops working).
export async function newTeamLink(id: string): Promise<ActionResult> {
  if (id === SAMPLE_ID) return { ok: false, message: "This is the example." };
  const { item } = await getJoinedOne(id);
  if (!item) return { ok: false, message: "Couldn't find that event." };
  const r = await saveKit(id, { ...item.kit, token: newToken() });
  if (r.ok) refresh(id);
  return r;
}

// Leave: removes the kit; the listing stays in My applications.
export async function leaveEvent(id: string): Promise<ActionResult> {
  if (id === SAMPLE_ID) return { ok: false, message: "This is the example." };
  const supabase = await createClient();
  const { error } = await supabase.from("tracked_items").update({ kit: null, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  refresh();
  return { ok: true };
}
