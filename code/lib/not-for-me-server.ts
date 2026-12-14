import { readCache, writeCache } from "@/lib/agent/cache";
import type { NotForMe, StudentForMatch } from "@/lib/match";

// Where "Not for me" choices are kept (7 Dec): one saved row per student in
// the server-only saved-replies table (fetch_cache), so no new database table
// was needed. The latest 150 choices.
const key = (userId: string) => `notforme:${userId}`;

export async function notForMeList(userId: string): Promise<NotForMe[]> {
  const row = await readCache<{ items?: NotForMe[] }>(key(userId)).catch(() => null);
  return row?.ok && Array.isArray(row.data.items) ? row.data.items : [];
}

export async function saveNotForMe(userId: string, item: NotForMe | null, removeId?: string): Promise<void> {
  const now = (await notForMeList(userId)).filter((n) => n.id !== item?.id && n.id !== removeId);
  await writeCache(key(userId), "agent", true, { items: (item ? [item, ...now] : now).slice(0, 150) });
}

// The match profile plus the student's "Not for me" choices.
export async function withNotForMe(student: StudentForMatch, userId: string | null | undefined): Promise<StudentForMatch> {
  if (!userId) return student;
  const list = await notForMeList(userId);
  return list.length ? { ...student, notForMe: list } : student;
}
