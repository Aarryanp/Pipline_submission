"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { draftAnswer as writeAnswer, recordByHand, sendInThread, stopFollowUps } from "@/lib/thread-server";
import type { ActionResult } from "./actions";

// After the first email (7 Dec): follow-ups and answers. Each one only goes
// out when the student presses Approve.

const refresh = (id: string) => {
  revalidatePath("/pipeline");
  revalidatePath(`/pitch/${id}`);
  revalidatePath("/home");
};

export async function sendFollowUp(id: string, mail: { subject: string; body: string }): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to send." };
  const r = await sendInThread(user.id, id, "followup", mail);
  refresh(id);
  return { ...r, sent: r.ok };
}

export async function sendAnswer(id: string, mail: { subject: string; body: string }): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to send." };
  const r = await sendInThread(user.id, id, "answer", mail);
  refresh(id);
  return { ...r, sent: r.ok };
}

export async function setFollowUpsStopped(id: string, stopped: boolean): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in first." };
  const ok = await stopFollowUps(user.id, id, stopped);
  refresh(id);
  return { ok, message: ok ? (stopped ? "No more follow-ups to this business." : "Follow-ups are back on.") : "Couldn't change that." };
}

export async function draftAnswer(id: string, theirReply: string) {
  const user = await getSessionUser();
  if (!user) return { ok: false as const, message: "Sign in first." };
  return writeAnswer(user.id, id, theirReply);
}

// They said no: the pitch is closed and their page is hidden.
export async function markSaidNo(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("pitches").update({ status: "declined" }).eq("id", id).in("status", ["sent", "opened", "replied"]);
  refresh(id);
  return error ? { ok: false, message: error.message } : { ok: true, message: "Marked as a no. Their page is hidden and nothing more goes out." };
}

// Sent from their own mail (8 Dec): record the follow-up or answer.
export async function markThreadSentByHand(id: string, what: "followup" | "answer", mail: { subject: string; body: string }): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in first." };
  const r = await recordByHand(user.id, id, what, mail);
  refresh(id);
  return { ...r, sent: r.ok };
}

// They replied, and Pipline can't see your inbox: say so here, and the
// follow-ups stop.
export async function markReplied(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("pitches").update({ status: "replied" }).eq("id", id).in("status", ["sent", "opened"]);
  refresh(id);
  return error ? { ok: false, message: error.message } : { ok: true, message: "Got it. No more follow-ups. Paste their reply below and Pip writes your answer." };
}
