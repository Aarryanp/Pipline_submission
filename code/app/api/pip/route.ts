import { getSessionUser } from "@/lib/auth";
import { readCache, writeCache } from "@/lib/agent/cache";
import { changeKit } from "@/lib/joined";
import { greeting, skillNames, TONES, type Tone, type Turn } from "@/lib/pip";
import { findListing, pipFacts, pipSpeak, pipTalk, pipTipsFor } from "@/lib/pip-server";
import { trackOpportunity, writeApplicationNote } from "@/app/(app)/opportunities/actions";
import { addResumeSkills } from "@/app/(app)/profile/resume/actions";
import type { KitChange } from "@/lib/brief2proof";

export const maxDuration = 60;

const fail = (error: string, status = 400) => Response.json({ error }, { status });

// Pip (lib/pip.ts).
// GET ?screen=/path   Pip's hello for this screen and its tips (no model call).
// GET ?tips=1         only the tips.
// POST intent=talk    one turn, typed (text) or spoken (audio clip).
// POST intent=voice   Pip's reply as a short WAV clip.
// POST intent=apply   save the suggestions the student approved.
export async function GET(request: Request) {
  const url = new URL(request.url);
  // ?tips=1: only Pip's tips (asked once in a while, to speak up on its own).
  if (url.searchParams.get("tips")) return Response.json({ userId: (await getSessionUser())?.id ?? null, tips: await pipTipsFor() }, { headers: { "Cache-Control": "private, no-store" } });
  const screen = url.searchParams.get("screen") ?? "/home";
  const [facts, tips] = await Promise.all([pipFacts(screen), pipTipsFor().catch(() => [])]);
  return Response.json({ greeting: greeting(facts), signedIn: facts.signedIn, eventId: facts.open?.id ?? null, tips });
}

export async function POST(request: Request) {
  const host = request.headers.get("host");
  if (!host || request.headers.get("origin") !== `${new URL(request.url).protocol}//${host}`) return fail("Open Pipline first.", 403);
  if (Number(request.headers.get("content-length")) > 4 * 1024 * 1024) return fail("That recording is too long. Keep it under a minute or two.", 413);
  // Pip uses free AI allowances (Groq, Gemini), so it talks with signed-in students only.
  const user = await getSessionUser();
  if (!user) return fail("Sign in and I can help with your own work!", 401);

  const form = await request.formData().catch(() => null);
  if (!form) return fail("Couldn't read that. Try again.");
  const read = (k: string) => String(form.get(k) ?? "").trim();
  const intent = read("intent");

  if (intent === "voice") {
    const text = read("text").slice(0, 600);
    const tone = ((TONES as readonly string[]).includes(read("tone")) ? read("tone") : "cheerful") as Tone;
    if (!text) return fail("Nothing to say.");
    try {
      const clip = await pipSpeak(text, tone, read("voice"));
      return new Response(clip as BodyInit, { headers: { "content-type": "audio/wav", "cache-control": "no-store" } });
    } catch {
      return fail("Pip's voice is resting. Using the browser's voice for now.", 503);
    }
  }

  if (intent === "apply") {
    const id = read("event");
    let changes: KitChange[] = [];
    try {
      changes = (JSON.parse(read("changes") || "[]") as KitChange[]).filter((c) => c && typeof c === "object").slice(0, 10);
    } catch {}
    const r = await changeKit(id, changes);
    return r.ok ? Response.json({ applied: r.applied, message: r.message }) : fail(r.message ?? "Couldn't save that.");
  }

  // A button on one of Pip's action cards (7 Dec): save a listing or write
  // its application note. Opening a draft or Find businesses is just a link.
  if (intent === "act") {
    const kind = read("kind");
    if (kind === "add_skills") {
      const r = await addResumeSkills(skillNames(read("ref")));
      return r.ok ? Response.json({ message: r.message, added: r.added }) : fail(r.message);
    }
    const o = await findListing(read("ref"));
    if (!o) return fail("I can't find that listing any more. It may have closed.");
    if (kind === "save_listing") {
      const r = await trackOpportunity(o, "saved");
      return r.ok ? Response.json({ message: `Saved. It's in My applications${o.deadline ? ", and I'll remind you before it closes" : ""}.` }) : fail(r.message ?? "Couldn't save it.");
    }
    if (kind === "write_note") {
      const r = await writeApplicationNote(o);
      return r.ok ? Response.json({ note: r.note, message: "Here's your note. Change anything that isn't quite you." }) : fail(r.message);
    }
    return fail("Pip can't do that.");
  }

  if (intent !== "talk") return fail("Pip can't do that.");
  // The link is public now, so each student gets a daily number of chats
  // with Pip (PIP_DAILY_LIMIT, default 60), counted per day in India time.
  // Kept in the fetch_cache table, so no new table is needed.
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const capKey = `cap:pip:${user.id}:${day}`;
  const used = ((await readCache<{ n?: number }>(capKey).catch(() => null))?.data?.n ?? 0);
  if (used >= (Number(process.env.PIP_DAILY_LIMIT) || 60)) return fail("We've had a lot of chats today! I'll be fresh again tomorrow morning.", 429);
  await writeCache(capKey, "agent", true, { n: used + 1 }).catch(() => {});
  let history: Turn[] = [];
  try {
    history = (JSON.parse(read("history") || "[]") as Turn[])
      .filter((t) => t && (t.who === "you" || t.who === "pip") && typeof t.text === "string")
      .slice(-10)
      .map((t) => ({ who: t.who, text: t.text.slice(0, 1500) }));
  } catch {}
  const audio = form.get("audio");
  const text = read("text").slice(0, 2000);
  if (!(audio instanceof File && audio.size) && !text) return fail("Say or type something first.");
  try {
    const [facts, tips] = await Promise.all([pipFacts(read("screen") || "/home"), pipTipsFor().catch(() => [])]);
    facts.tips = tips.map((t) => `${t.title}: ${t.text}`);
    const input =
      audio instanceof File && audio.size
        ? { audio: { mimeType: (audio.type || "audio/webm").split(";")[0], data: Buffer.from(await audio.arrayBuffer()).toString("base64") } }
        : { text };
    return Response.json({ ...(await pipTalk(facts, input, history)), eventId: facts.open?.id ?? null });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return fail(/busy|free limit/i.test(m) ? "I'm a bit out of breath (free AI limit). Try again in a minute?" : m || "I couldn't think that through. Try again?", 502);
  }
}
