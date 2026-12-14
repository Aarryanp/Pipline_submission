// Server only: uses the Supabase secret key and the Gemini key.
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { pipSpeak } from "@/lib/pip-server";
import { VOICE_VERSION, type Tone } from "@/lib/pip";

// Pip's fixed lines (the intro and the tour) never change, so each clip is
// made by Gemini once and kept in Supabase Storage (bucket "pip-voice").
// After that every visitor gets the saved clip in a moment, even after a new
// deploy, and Gemini's small free limit is never hit twice for the same line.
const BUCKET = "pip-voice";
let bucketReady = false;

export async function fixedClip(text: string, tone: Tone, voice: string): Promise<Uint8Array> {
  const name = `${createHash("sha1").update(`${VOICE_VERSION}|${voice}|${tone}|${text}`).digest("hex")}.wav`;
  const admin = process.env.SUPABASE_SECRET_KEY ? createAdminClient() : null;
  if (admin) {
    const { data } = await admin.storage.from(BUCKET).download(name);
    if (data) return new Uint8Array(await data.arrayBuffer());
  }
  const clip = await pipSpeak(text, tone, voice);
  if (admin) {
    if (!bucketReady) {
      await admin.storage.createBucket(BUCKET, { public: false }).catch(() => null);
      bucketReady = true;
    }
    await admin.storage.from(BUCKET).upload(name, clip, { contentType: "audio/wav", upsert: true }).catch(() => null);
  }
  return clip;
}

export const clipHeaders = { "content-type": "audio/wav", "cache-control": "public, max-age=86400, s-maxage=31536000, immutable" };
