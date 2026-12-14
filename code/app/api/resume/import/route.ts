import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readResumePdf } from "@/lib/resume-import";
import type { GeminiTry } from "@/lib/gemini";
import { cleanResume } from "@/lib/resume";

// Upload a resume PDF and get the filled-in resume back. The PDF is sent
// straight here (no storage folder needed) and read by Gemini. The editor
// then saves the filled-in resume straight away. Reading takes about 20 seconds.
export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // Vercel accepts uploads up to about 4.5 MB

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ ok: false, message: "Sign in to upload your resume." }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok: false, message: "No file came through. Try again." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ ok: false, message: "That PDF is over 4 MB. Export a smaller one." }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString() !== "%PDF-") return NextResponse.json({ ok: false, message: "That file isn't a PDF. Export your resume as a PDF." }, { status: 400 });

  let current;
  try {
    current = cleanResume(JSON.parse(String(form?.get("current") ?? "{}")));
  } catch {
    current = cleanResume({});
  }
  const trace: GeminiTry[] = [];
  const out = await readResumePdf(bytes.toString("base64"), current, trace);
  // Server-Timing shows, in the browser's Network panel, which model read
  // the PDF and how long each try took (no content, just names and times).
  const timing = trace.map((t, i) => `try${i};desc="${t.model} ${t.status}";dur=${t.ms}`).join(", ");
  return NextResponse.json(out, { status: out.ok ? 200 : 502, headers: timing ? { "Server-Timing": timing } : {} });
}
