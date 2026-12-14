import { corsHeaders, json, studentFromRequest } from "@/lib/agent/auth";
import { findForSearch } from "@/lib/agent/find";
import { parseSkills } from "@/lib/skill-packs";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readCache, writeCache } from "@/lib/agent/cache";
import { findLimit, findsUsedToday } from "@/lib/find-limit";

// POST /api/agent/search  (called by "Run the agent" in the phone app)
// Body: { skills: ["web", "seo"], sector, city, count }
// Saves the search, picks businesses (step 1) and claims them.
// Returns { searchId, leads: [{ id, name, website }], note }.
// The app then calls /api/agent/company once per business.

export const maxDuration = 300; // Maps + web search + AI checks can take a while (6 Dec)

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function POST(req: Request) {
  if (!process.env.SUPABASE_SECRET_KEY) return json({ error: "The server is missing its Supabase secret key." }, 503);
  const studentId = await studentFromRequest(req);
  if (!studentId) return json({ error: "Sign in to run a search." }, 401);

  const body = await req.json().catch(() => ({}));
  const skills = parseSkills(body.skills ?? body.skill);
  const sector = String(body.sector ?? "").trim();
  const city = String(body.city ?? "").trim();
  const count = Math.min(Math.max(Number(body.count) || 10, 1), 20);
  if (!sector || !city) return json({ error: "Pick a type of business and a city." }, 400);

  const db = createAdminClient();
  const { data: student } = await db.from("students").select("id").eq("id", studentId).maybeSingle();
  if (!student) return json({ error: "Save your profile first, so the agent knows what you offer." }, 400);

  // The link is public, so each student gets FIND_DAILY_LIMIT new Find runs a
  // day (lib/find-limit.ts). Saved businesses, Opportunities and everything
  // else stay unlimited.
  const limit = findLimit();
  if ((await findsUsedToday(studentId)) >= limit) return json({ error: `You've used today's ${limit === 1 ? "search" : `${limit} searches`}. Your saved businesses are all still here, and you can find more tomorrow.` }, 429);

  const { data: search, error } = await db.from("searches").insert({ student_id: studentId, skill_type: skills.join(","), sector, city, count }).select("id").single();
  if (error || !search) return json({ error: "Couldn't save the search." }, 500);

  // The web app asks for { stream: true }: one line of JSON per step (searching
  // Google Maps, checking ratings...), so the screen can show the work live.
  // If the browser leaves or the connection drops, the server finishes anyway
  // and saves the answer; the screen then asks for it with GET below.
  if (body.stream) {
    const enc = new TextEncoder();
    let ctrl: ReadableStreamDefaultController<Uint8Array> | null = null;
    let open = true;
    const send = (o: unknown) => {
      if (!open || !ctrl) return;
      try {
        ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      } catch {
        open = false;
      }
    };
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        ctrl = c;
        send({ type: "search", searchId: search.id });
      },
      cancel() {
        open = false;
      },
    });
    const ping = setInterval(() => send({ type: "ping" }), 8000);
    const key = `searchrun:${search.id}`;
    const work = findForSearch({ studentId, sector, city, count, onStep: (text) => send({ type: "step", text }) })
      .then(async ({ leads, note }) => {
        await writeCache(key, "agent", true, { studentId, leads, note }).catch(() => {});
        send({ type: "result", searchId: search.id, leads, note });
      })
      .catch(async (e) => {
        const error = e instanceof Error ? e.message : "Finding businesses failed.";
        await writeCache(key, "agent", false, { studentId, error }).catch(() => {});
        send({ type: "error", error });
      })
      .finally(() => {
        clearInterval(ping);
        if (open) {
          open = false;
          try {
            ctrl?.close();
          } catch {}
        }
      });
    after(() => work);
    return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  }

  try {
    const { leads, note } = await findForSearch({ studentId, sector, city, count });
    return json({ searchId: search.id, leads, note });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Finding businesses failed." }, 502);
  }
}

// GET /api/agent/search?searchId=…  The saved answer of a search whose
// connection dropped. { pending: true } while it's still being worked on.
export async function GET(req: Request) {
  const studentId = await studentFromRequest(req);
  if (!studentId) return json({ error: "Sign in first." }, 401);
  const searchId = new URL(req.url).searchParams.get("searchId") ?? "";
  if (!searchId) return json({ error: "No search." }, 400);
  const saved = await readCache<{ studentId: string; leads?: unknown[]; note?: string; error?: string }>(`searchrun:${searchId}`).catch(() => null);
  if (!saved) return json({ pending: true });
  if (saved.data.studentId !== studentId) return json({ error: "Not your search." }, 403);
  if (!saved.ok) return json({ error: saved.data.error ?? "Finding businesses failed." }, 502);
  return json({ searchId, leads: saved.data.leads ?? [], note: saved.data.note ?? null });
}
