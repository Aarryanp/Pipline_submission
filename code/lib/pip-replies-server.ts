import { createHash } from "node:crypto";
import { accessToken, getGmailAccount } from "./gmail";
import { incomingReplies } from "./gmail-replies";
import { createAdminClient } from "./supabase/admin";
import { createClient } from "./supabase/server";
import type { Notice } from "./pip-notice";

export async function gmailMetadata(path: string, token: string, fields: string) {
  const url = new URL("https://gmail.googleapis.com/gmail/v1/users/me/" + path);
  url.searchParams.set("format", "metadata");
  url.searchParams.set("fields", fields);
  for (const name of ["To", "Auto-Submitted", "Message-ID"]) url.searchParams.append("metadataHeaders", name);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (res.status === 404) return null; // a deleted message or a different connected mailbox
  if (!res.ok) throw new Error("Gmail reply check unavailable");
  return res.json();
}

// Rotate through sent pitches in small batches. Reopening the app resumes
// from its cursor. RLS plus the student filter scopes the scan to this account.
export async function syncPitchReplies(studentId: string, after: string | null) {
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const account = await getGmailAccount(studentId);
  if (!account?.replyAccess) return null;
  const db = await createClient();
  let query = db.from("messages").select("id, gmail_id, pitch_id, pitches!inner(student_id)")
    .eq("pitches.student_id", studentId).eq("kind", "first").not("gmail_id", "is", null)
    .order("id").limit(8);
  if (after) query = query.gt("id", after);
  const { data, error } = await query;
  if (error) throw error;
  if (!data?.length) return null;
  const token = await accessToken(account.refreshToken);
  const admin = createAdminClient();
  await Promise.all(data.map(async (sent) => {
    const original = await gmailMetadata("messages/" + encodeURIComponent(sent.gmail_id), token, "threadId");
    if (!original?.threadId) return;
    const thread = await gmailMetadata("threads/" + encodeURIComponent(original.threadId), token, "messages(id,internalDate,labelIds,payload/headers)");
    const replies = incomingReplies(thread?.messages ?? [], sent.gmail_id, account.email);
    if (!replies.length) return;
    // Stable UUID keys make simultaneous tabs and repeated scans idempotent.
    const rows = replies.map((m) => ({
      id: createHash("sha256").update(`pip-reply:${sent.pitch_id}:${m.id}`).digest("hex").slice(0, 32),
      pitch_id: sent.pitch_id, kind: "reply", gmail_id: m.id, at: new Date(Number(m.internalDate)).toISOString(),
    }));
    const saved = await admin.from("messages").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (saved.error) throw saved.error;
    const updated = await admin.from("pitches").update({ status: "replied" }).eq("id", sent.pitch_id)
      .eq("student_id", studentId).in("status", ["sent", "opened"]);
    if (updated.error) throw updated.error;
  }));
  return data.length === 8 ? data[data.length - 1].id as string : null;
}

export async function replyNotices(studentId: string): Promise<Notice[]> {
  const db = await createClient();
  const { data, error } = await db.from("messages")
    .select("id, at, pitch_id, pitches!inner(student_id, companies(name))")
    .eq("kind", "reply").eq("pitches.student_id", studentId).order("at", { ascending: false }).limit(20);
  if (error) throw error;
  const rows = data as unknown as { id: string; at: string; pitch_id: string; pitches: { companies: { name: string } | null } }[];
  return rows.map((r) => ({
    id: `reply:${r.id}`, title: `${r.pitches.companies?.name || "A business"} replied`,
    text: "I found a reply to your pitch. Open Gmail to read it.", action: "View pitch", href: `/pitch/${r.pitch_id}`, at: Date.parse(r.at),
  }));
}
