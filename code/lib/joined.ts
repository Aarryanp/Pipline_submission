// Joined hackathons and competitions (Brief2Proof). Each one is a row in
// tracked_items with a `kit`: the brief, its requirements, the team and the
// last check. Signed out (or nothing joined yet) the screen shows the
// example kit from lib/sample-kit.ts. Server only.
import { cache } from "react";
import { getViewer } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TrackStatus } from "@/lib/types";
import type { Opportunity } from "@/lib/unstop";
import { applyKitChange, type Kit, type KitChange } from "@/lib/brief2proof";
import { sampleKit, sampleKitOpportunity } from "@/lib/sample-kit";

export type Joined = { id: string; ref: string; status: TrackStatus; data: Opportunity; kit: Kit; updated_at: string };

export const SAMPLE_ID = "example";
export const sampleJoined = (): Joined => ({ id: SAMPLE_ID, ref: sampleKitOpportunity.id, status: "applied", data: sampleKitOpportunity, kit: sampleKit, updated_at: sampleKit.readAt });

const needsColumn = (msg: string) => /kit/.test(msg) && /column|schema cache/.test(msg);

export const getJoined = cache(async (): Promise<{ items: Joined[]; sample: boolean; signedIn: boolean; needsSetup: boolean }> => {
  const viewer = await getViewer();
  if (!viewer) return { items: [sampleJoined()], sample: true, signedIn: false, needsSetup: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tracked_items")
    .select("id, ref, status, data, kit, updated_at")
    .eq("student_id", viewer.userId)
    .not("kit", "is", null)
    .order("updated_at", { ascending: false });
  if (error) return { items: [], sample: false, signedIn: true, needsSetup: needsColumn(error.message) || /tracked_items/.test(error.message) };
  return { items: (data as Joined[]) ?? [], sample: false, signedIn: true, needsSetup: false };
});

export async function getJoinedOne(id: string): Promise<{ item: Joined | null; sample: boolean }> {
  if (id === SAMPLE_ID) return { item: sampleJoined(), sample: true };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { item: null, sample: false };
  const viewer = await getViewer();
  if (!viewer) return { item: null, sample: false };
  const supabase = await createClient();
  const { data } = await supabase.from("tracked_items").select("id, ref, status, data, kit, updated_at").eq("id", id).not("kit", "is", null).maybeSingle();
  return { item: (data as Joined) ?? null, sample: false };
}

// Saves a kit for the signed-in student (row-level security makes sure it's theirs).
export async function saveKit(id: string, kit: Kit): Promise<{ ok: boolean; message?: string }> {
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("tracked_items")
    .update({ kit, updated_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", id);
  if (error) return { ok: false, message: needsColumn(error.message) ? "Joining needs one database update first (brief2proof.sql)." : error.message };
  if (!count) return { ok: false, message: "Couldn't find that event." };
  return { ok: true };
}

// Reads, changes and saves in one go, so the screen and Pip share the same rules.
export async function changeKit(id: string, changes: KitChange[]): Promise<{ ok: boolean; kit?: Kit; applied: number; message?: string }> {
  const { item } = await getJoinedOne(id);
  if (!item || id === SAMPLE_ID) return { ok: false, applied: 0, message: "Couldn't find that event." };
  let kit = item.kit;
  let applied = 0;
  let message: string | undefined;
  for (const c of changes.slice(0, 20)) {
    const r = applyKitChange(kit, c);
    if (r.ok) {
      kit = r.kit;
      applied++;
    } else message ??= r.message;
  }
  if (!applied) return { ok: false, applied, message: message ?? "Nothing to change." };
  const saved = await saveKit(id, kit);
  return saved.ok ? { ok: true, kit, applied, message } : { ok: false, applied: 0, message: saved.message };
}

// The team page (/team/<token>): anyone with the private link can see the
// dashboard, read-only. Uses the server key because teammates don't sign in;
// only what the page shows is returned.
export async function getTeamView(token: string): Promise<{ data: Opportunity; kit: Kit } | null> {
  if (token === "example") return { data: sampleKitOpportunity, kit: sampleKit };
  if (!/^[a-z0-9]{12,24}$/.test(token)) return null;
  const { data } = await createAdminClient().from("tracked_items").select("data, kit").eq("kit->>token", token).maybeSingle();
  if (!data?.kit) return null;
  const kit = data.kit as Kit;
  return { data: data.data as Opportunity, kit: { ...kit, brief: "", members: kit.members.map((m) => ({ ...m, email: "" })) } };
}
