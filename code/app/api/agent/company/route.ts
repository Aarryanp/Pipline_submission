import { after } from "next/server";
import { corsHeaders, json, studentFromRequest } from "@/lib/agent/auth";
import { processCompany, savedResult } from "@/lib/agent/process";
import { parseSkills } from "@/lib/skill-packs";
import { createAdminClient } from "@/lib/supabase/admin";

// POST /api/agent/company
// Body: { searchId, companyId, skills }
// Runs steps 2–8 for one business: read and measure the site, quality gate,
// find an email, draft the pitch. Returns what happened, for the Search screen.

export const maxDuration = 180; // PageSpeed can take up to a minute and a half

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function POST(req: Request) {
  if (!process.env.SUPABASE_SECRET_KEY) return json({ error: "The server is missing its Supabase secret key." }, 503);
  const studentId = await studentFromRequest(req);
  if (!studentId) return json({ error: "Sign in first." }, 401);
  const body = await req.json().catch(() => ({}));
  if (!body.companyId) return json({ error: "Which business?" }, 400);
  // No skills sent ("Check now" in Clients): use the ones from this student's latest search.
  let skills = body.skills ?? body.skill;
  if (!skills) {
    const { data: last } = await createAdminClient().from("searches").select("skill_type").eq("student_id", studentId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    skills = last?.skill_type ?? null;
  }
  const job = { studentId, searchId: body.searchId ?? null, companyId: String(body.companyId), skills: parseSkills(skills) };

  // The web app asks for { stream: true }: one line of JSON per step as it happens
  // (Olostep mapping the site, reading pages, finding contacts...), then the result.
  // 6 Dec ("Load failed" many times): the check no longer depends on the
  // connection staying open. If the browser drops it (phone locked, app
  // switched, a flaky network), the server carries on and saves the result,
  // and the screen asks for it with GET below. A small "ping" line every few
  // seconds keeps the connection from looking idle during long waits.
  if (body.stream) {
    const enc = new TextEncoder();
    let ctrl: ReadableStreamDefaultController<Uint8Array> | null = null;
    let open = true;
    const send = (o: unknown) => {
      if (!open || !ctrl) return;
      try {
        ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      } catch {
        open = false; // the browser left; keep working anyway
      }
    };
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        ctrl = c;
      },
      cancel() {
        open = false;
      },
    });
    const ping = setInterval(() => send({ type: "ping" }), 8000);
    const work = processCompany({ ...job, onEvent: (e) => send({ type: "step", ...e }) })
      .then((result) => send({ type: "result", ...result }))
      .catch((e) => send({ type: "error", error: friendly(e) }))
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
    const result = await processCompany(job);
    return json(result);
  } catch (e) {
    return json({ error: friendly(e) }, 500);
  }
}

// GET /api/agent/company?companyId=...: the saved result for one business,
// or { pending: true } while the server is still checking it. Runs nothing.
export async function GET(req: Request) {
  if (!process.env.SUPABASE_SECRET_KEY) return json({ error: "The server is missing its Supabase secret key." }, 503);
  const studentId = await studentFromRequest(req);
  if (!studentId) return json({ error: "Sign in first." }, 401);
  const companyId = new URL(req.url).searchParams.get("companyId");
  if (!companyId) return json({ error: "Which business?" }, 400);
  const result = await savedResult(studentId, companyId);
  return json(result ?? { pending: true });
}

// What went wrong, in words the student can act on.
function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : "";
  if (/Olostep account problem \(402\)/.test(m)) return "Olostep is out of credits, so websites can't be read right now. Saved results still work.";
  if (/Olostep account problem \(401\)/.test(m)) return "The Olostep key isn't working. Check OLOSTEP_API_KEY in Vercel.";
  if (/Olostep account problem \(429\)/.test(m)) return "Olostep is busy right now. Press Try again in a minute.";
  if (/Gemini/.test(m)) return "Gemini is busy right now. Press Try again in a minute.";
  return m || "Checking this business failed. Press Try again.";
}
