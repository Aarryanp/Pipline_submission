import { createAdminClient } from "@/lib/supabase/admin";

// Each student gets FIND_DAILY_LIMIT new Find runs a day (default 5, India
// time) to keep Olostep credits for everyone. 8 Dec: raised from 1 so judges
// can try it more than once; a run costs roughly 30-60 Olostep credits. Shared by the search API, which
// enforces it, and the Find form, which shows it before you press the button.
export const findLimit = () => Number(process.env.FIND_DAILY_LIMIT) || 5;

export async function findsUsedToday(studentId: string): Promise<number> {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const { count } = await createAdminClient().from("searches").select("id", { count: "exact", head: true }).eq("student_id", studentId).gte("created_at", `${day}T00:00:00+05:30`);
  return count ?? 0;
}

export async function findsLeftToday(studentId: string): Promise<number> {
  if (!process.env.SUPABASE_SECRET_KEY) return findLimit();
  try {
    return Math.max(0, findLimit() - (await findsUsedToday(studentId)));
  } catch {
    return findLimit();
  }
}
