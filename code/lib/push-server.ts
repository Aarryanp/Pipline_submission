// Phone alerts, server half (7 Dec). Builds the same tips Pip shows in the
// app, but for a student who isn't looking (no sign-in cookie), so it reads
// with the secret key. Uses saved data only: listings come from the cache
// the Opportunities screen already filled, never a new Olostep read.
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { opportunityBoard, studentForMatch } from "@/lib/agent/opportunities";
import { nextDate } from "@/lib/brief2proof";
import { pipTips, type Tip } from "@/lib/pip-tips";
import { pushPicks, pushText } from "@/lib/push-pick";
import { hasPush, sendPush, type PushSub } from "@/lib/push";
import type { Student, TrackedItem } from "@/lib/types";
import type { Kit } from "@/lib/brief2proof";
import type { Opportunity } from "@/lib/unstop";
import { followUpState } from "@/lib/follow-ups";
import { readCacheMany } from "@/lib/agent/cache";
import { withNotForMe } from "@/lib/not-for-me-server";

// Follow-ups waiting for Approve count as emails ready (the daily run is when
// a 4-day-old pitch turns into a follow-up draft).
async function followUpsDue(db: ReturnType<typeof createAdminClient>, userId: string): Promise<number> {
  const { data } = await db.from("pitches").select("id, status, messages(kind, at)").eq("student_id", userId).in("status", ["sent", "opened"]);
  const rows = (data as { id: string; status: string; messages: { kind: string; at: string }[] }[] | null) ?? [];
  if (!rows.length) return 0;
  const extras = await readCacheMany<{ stopped?: boolean }>(rows.map((r) => `pitch-extra:${r.id}`));
  return rows.filter((r) => followUpState(r.status, r.messages ?? [], Boolean(extras.get(`pitch-extra:${r.id}`)?.data.stopped)).state === "due").length;
}

type Row = TrackedItem & { kit: Kit | null };
type SubRow = PushSub & { student_id: string };

async function tipsFor(db: ReturnType<typeof createAdminClient>, userId: string): Promise<Tip[]> {
  const [{ data: student }, { data: tracked }, { count: drafts }] = await Promise.all([
    db.from("students").select("*").eq("id", userId).maybeSingle(),
    db.from("tracked_items").select("id, ref, status, data, kit, updated_at").eq("student_id", userId),
    db.from("pitches").select("id", { count: "exact", head: true }).eq("student_id", userId).in("status", ["draft", "approved"]),
  ]);
  const followUps = await followUpsDue(db, userId).catch(() => 0);
  if (!student) return [];
  const s = student as Student;
  const match = await withNotForMe(studentForMatch(s), userId);
  const hasProfile = Boolean(s.skill_types?.length || s.interests?.length || s.resume);
  const board = hasProfile ? await opportunityBoard(match, "", false, true).catch(() => null) : null;
  const seen = new Set<string>();
  const matches = board
    ? [board.forYou, ...Object.values(board.byKind)]
        .flatMap((f) => f.matches)
        .filter((m) => (seen.has(m.opportunity.id) ? false : (seen.add(m.opportunity.id), true)))
        .sort((a, b) => b.score - a.score)
    : [];
  const rows = (tracked as Row[] | null) ?? [];
  return pipTips({
    now: Date.now(),
    notify: s.notify,
    student: match,
    matches,
    tracked: rows.map((r) => r.ref),
    pitchesWaiting: (drafts ?? 0) + followUps,
    joined: rows
      .filter((r): r is Row & { kit: Kit } => Boolean(r.kit))
      .map((r) => ({ id: r.id, data: r.data as Opportunity, left: r.kit.requirements.filter((q) => !q.done).length, next: nextDate(r.kit.dates, (r.data as Opportunity).deadline) })),
  });
}

// Sends to every phone of one student. Addresses a phone has dropped are deleted.
async function sendAll(db: ReturnType<typeof createAdminClient>, subs: SubRow[], msg: Parameters<typeof sendPush>[1]): Promise<number> {
  let sent = 0;
  for (const sub of subs) {
    const r = await sendPush(sub, msg);
    if (r === "sent") sent++;
    if (r === "gone") await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  }
  return sent;
}

// The daily run: for each student with alerts on, up to 2 new alerts.
export async function dailyPush(): Promise<{ students: number; alerts: number }> {
  if (!hasPush()) return { students: 0, alerts: 0 };
  const db = createAdminClient();
  const { data } = await db.from("push_subscriptions").select("endpoint, p256dh, auth, student_id");
  const byStudent = new Map<string, SubRow[]>();
  for (const s of (data as SubRow[] | null) ?? []) byStudent.set(s.student_id, [...(byStudent.get(s.student_id) ?? []), s]);
  let alerts = 0;
  for (const [userId, subs] of byStudent) {
    try {
      const tips = await tipsFor(db, userId);
      const { data: sentRows } = await db.from("push_sent").select("tip_id").eq("student_id", userId);
      const picks = pushPicks(tips, new Set(((sentRows as { tip_id: string }[] | null) ?? []).map((r) => r.tip_id)));
      for (const tip of picks) {
        if ((await sendAll(db, subs, pushText(tip))) > 0) {
          alerts++;
          await db.from("push_sent").upsert({ student_id: userId, tip_id: tip.id });
        }
      }
    } catch {
      // One student's data failing shouldn't stop the others.
    }
  }
  // Forget alerts older than 30 days, so the list stays small.
  await db.from("push_sent").delete().lt("sent_at", new Date(Date.now() - 30 * 86_400_000).toISOString());
  return { students: byStudent.size, alerts };
}

// Saves this phone for the signed-in student and sends a first alert, so they
// see right away that it works.
export async function savePushSub(userId: string, sub: PushSub): Promise<boolean> {
  const db = createAdminClient();
  const { error } = await db.from("push_subscriptions").upsert({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, student_id: userId }, { onConflict: "endpoint" });
  if (error) return false;
  // The first alert goes out after the answer, so the switch doesn't wait for it.
  after(() => sendPush(sub, { title: "Phone alerts are on", body: "Pip will tell you about drafts to approve, deadlines and new matches.", url: "/home", tag: "welcome" }));
  return true;
}

export async function removePushSub(userId: string, endpoint: string): Promise<void> {
  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("student_id", userId);
}
