"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { removeGmailAccount } from "@/lib/gmail";

// Settings > Gmail > Disconnect: forget the token and tell Google.
export async function disconnectGmail(): Promise<{ ok: boolean; message: string }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in first." };
  await removeGmailAccount(user.id);
  revalidatePath("/settings");
  return { ok: true, message: "Gmail disconnected." };
}

export type Notify = { replies: boolean; matches: boolean; deadlines: boolean };

// Saves which emails the student wants (students.notify). The daily job reads
// this before sending a reminder.
export async function saveNotify(next: Notify): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Sign in to change notifications." };
  const notify = { replies: Boolean(next.replies), matches: Boolean(next.matches), deadlines: Boolean(next.deadlines) };
  const { error } = await supabase.from("students").update({ notify }).eq("id", data.user.id);
  if (error) return { ok: false, message: /notify/.test(error.message) ? "Saving needs one database update first (the notify column)." : error.message };
  return { ok: true, message: "Saved." };
}

// Deletes the account and everything in it: profile, businesses, pitches,
// saved opportunities, photo and resume files. Then signs out and goes to the
// welcome page.
// Supabase only lets files be deleted through its Storage API (a database
// delete on storage.objects is refused), and it won't delete a sign-in that
// still owns files. So: first remove this student's files from each bucket
// (avatars/<id>/..., resumes/<id>/...), then delete the sign-in, which also
// deletes every row linked to it. Both need the server's secret key.
const BUCKETS = ["avatars", "resumes"];

export async function deleteAccount(): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "You're not signed in." };
  if (!process.env.SUPABASE_SECRET_KEY) return { ok: false, message: "Deleting accounts is switched off here (no SUPABASE_SECRET_KEY)." };
  const id = data.user.id;
  const admin = createAdminClient();

  for (const bucket of BUCKETS) {
    const { data: files, error } = await admin.storage.from(bucket).list(id, { limit: 1000 });
    if (error) {
      if (/not found/i.test(error.message)) continue; // that bucket was never made
      return { ok: false, message: "Couldn't remove your files. Nothing was deleted. Try again." };
    }
    const paths = (files ?? []).map((f) => `${id}/${f.name}`);
    if (!paths.length) continue;
    const { error: removeError } = await admin.storage.from(bucket).remove(paths);
    if (removeError) return { ok: false, message: "Couldn't remove your files. Nothing else was deleted. Try again." };
  }

  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return { ok: false, message: "Your files are gone, but deleting the account failed. Try again." };
  await supabase.auth.signOut({ scope: "local" });
  // The page then wipes what this browser kept (Pip's chat, tips, the tour)
  // and opens the welcome page fresh (settings-controls.tsx).
  return { ok: true, message: "Your account is deleted." };
}
