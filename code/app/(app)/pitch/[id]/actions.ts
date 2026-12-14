"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { emailPasses } from "@/lib/pitch-rules";
import { getSessionUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { DAILY_LIMIT, GmailError, getGmailAccount, gmailLive, sendGmail } from "@/lib/gmail";

// Server actions for the Pitch review screen. Each one checks who is signed
// in (row-level security only lets a student change their own pitches).
// Approve saves the email as approved, then sends it from the student's
// Gmail if it's connected (Settings > Connect Gmail). Nothing is ever sent
// without that press.

export type ActionResult = { ok: boolean; message: string; sent?: boolean; undone?: boolean };

type Draft = { subject: string; body: string; personalLine: string };

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ? supabase : null;
}

// quiet: the save that runs a moment after you stop typing. It doesn't
// refresh the screen (you're still typing in it).
export async function saveDraft(id: string, draft: Draft, quiet = false): Promise<ActionResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, message: "Sign in to save changes." };
  const { error } = await supabase
    .from("pitches")
    .update({ email_subject: draft.subject, email_body: draft.body, personal_line: draft.personalLine || null })
    .eq("id", id)
    .eq("status", "draft");
  if (error) return { ok: false, message: error.message };
  if (!quiet) revalidatePath(`/pitch/${id}`);
  return { ok: true, message: "Saved." };
}

export async function approvePitch(id: string, draft: Draft): Promise<ActionResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, message: "Sign in to approve." };
  if (!emailPasses(draft.body)) return { ok: false, message: "Fix the email checks first." };
  const { error } = await supabase
    .from("pitches")
    .update({
      email_subject: draft.subject,
      email_body: draft.body,
      personal_line: draft.personalLine || null,
      status: "approved",
      approved_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "draft");
  if (error) return { ok: false, message: error.message };
  const sent = await sendApproved(id);
  return sent.ok ? sent : { ok: true, message: `Approved. ${sent.message}` };
}

// Sends one approved pitch from the student's Gmail. Used right after
// Approve, and by "Send now" for pitches approved before Gmail was connected.
export async function sendApproved(id: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to send." };
  const db = createAdminClient();
  const done = () => {
    revalidatePath("/pipeline");
    revalidatePath(`/pitch/${id}`);
    revalidatePath("/home");
  };

  const account = await getGmailAccount(user.id);
  if (!account) {
    done();
    return { ok: false, message: "Connect Gmail in Settings to send it from your own address." };
  }

  // The daily limit: at most 15 new pitches a day (India time).
  const now = Date.now();
  const ist = 5.5 * 3600 * 1000;
  const dayStart = new Date(Math.floor((now + ist) / 86400000) * 86400000 - ist).toISOString();
  const { count } = await db.from("pitches").select("id", { count: "exact", head: true }).eq("student_id", user.id).gte("sent_at", dayStart);
  if ((count ?? 0) >= DAILY_LIMIT) {
    done();
    return { ok: false, message: `You've sent ${DAILY_LIMIT} new pitches today, the daily limit. Send this one tomorrow.` };
  }

  // Claim it first (sent_at set only if still empty), so a double press can't send twice.
  const { data: pitch } = await db
    .from("pitches")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", id)
    .eq("student_id", user.id)
    .eq("status", "approved")
    .is("sent_at", null)
    .select("email_subject, email_body, contacts(email), students(name)")
    .maybeSingle();
  if (!pitch) {
    done();
    return { ok: false, message: "This email was already sent, or isn't approved." };
  }
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  const to = one(pitch.contacts as { email: string | null } | { email: string | null }[] | null)?.email;
  const name = one(pitch.students as { name: string | null } | { name: string | null }[] | null)?.name ?? null;
  const unclaim = () => db.from("pitches").update({ sent_at: null }).eq("id", id);
  if (!to) {
    await unclaim();
    return { ok: false, message: "There's no email address for this business yet." };
  }

  // Test mode (GMAIL_LIVE not on): it goes to the student's own Gmail instead.
  const live = gmailLive();
  try {
    const { id: gmailId } = await sendGmail(account.refreshToken, {
      fromName: name,
      fromEmail: account.email,
      to: live ? to : account.email,
      subject: live ? pitch.email_subject ?? "" : `[Test, would go to ${to}] ${pitch.email_subject ?? ""}`,
      body: pitch.email_body ?? "",
    });
    await db.from("pitches").update({ status: "sent" }).eq("id", id);
    await db.from("messages").insert({ pitch_id: id, kind: "first", gmail_id: gmailId });
    done();
    return { ok: true, sent: true, message: live ? `Sent from ${account.email}.` : `Test mode: sent to your own Gmail (${account.email}), not to the business.` };
  } catch (e) {
    await unclaim();
    done();
    const msg = e instanceof GmailError ? e.message : "Gmail didn't accept the email. Try again in a minute.";
    console.error("Sending failed:", e);
    return { ok: false, message: msg };
  }
}

// "I sent it" (8 Dec): the student opened the draft in their own Gmail or
// mail app and sent it from there, without connecting Gmail to Pipline. This
// only records that it went out, so follow-ups start counting. Pressing it is
// the approval; the same checks and daily limit apply.
export async function markSentByHand(id: string, draft: Draft): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in first." };
  if (!emailPasses(draft.body)) return { ok: false, message: "Fix the email checks first." };
  const db = createAdminClient();
  const now = Date.now();
  const ist = 5.5 * 3600 * 1000;
  const dayStart = new Date(Math.floor((now + ist) / 86400000) * 86400000 - ist).toISOString();
  const { count } = await db.from("pitches").select("id", { count: "exact", head: true }).eq("student_id", user.id).gte("sent_at", dayStart);
  if ((count ?? 0) >= DAILY_LIMIT) return { ok: false, message: `That's ${DAILY_LIMIT} new pitches today, the daily limit. Send this one tomorrow.` };
  const at = new Date().toISOString();
  const { data } = await db
    .from("pitches")
    .update({ email_subject: draft.subject, email_body: draft.body, personal_line: draft.personalLine || null, status: "sent", approved_at: at, sent_at: at })
    .eq("id", id)
    .eq("student_id", user.id)
    .in("status", ["draft", "approved"])
    .is("sent_at", null)
    .select("id")
    .maybeSingle();
  if (!data) return { ok: false, message: "This one is already marked as sent." };
  await db.from("messages").insert({ pitch_id: id, kind: "first", at });
  revalidatePath("/pipeline");
  revalidatePath(`/pitch/${id}`);
  revalidatePath("/home");
  return { ok: true, sent: true, message: "Marked as sent. If they don't reply in 4 days, a follow-up will be ready here." };
}

// "Bring back" on a skipped email: it's a draft again.
export async function unskipPitch(id: string): Promise<ActionResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, message: "Sign in first." };
  const { error } = await supabase.from("pitches").update({ status: "draft" }).eq("id", id).eq("status", "skipped");
  if (error) return { ok: false, message: error.message };
  revalidatePath("/pipeline");
  revalidatePath(`/pitch/${id}`);
  return { ok: true, message: "It's back in your drafts." };
}

export async function skipPitch(id: string): Promise<ActionResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, message: "Sign in to skip." };
  const { error } = await supabase.from("pitches").update({ status: "skipped" }).eq("id", id).eq("status", "draft");
  if (error) return { ok: false, message: error.message };
  revalidatePath("/pipeline");
  return { ok: true, message: "Skipped." };
}
