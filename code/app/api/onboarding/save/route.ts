import { NextResponse } from "next/server";
import { saveProfile } from "@/app/(app)/profile/actions";

// Saves the setup answers. A plain address instead of a server action: its
// name never changes between releases, so a setup page opened before a new
// release still saves (that was the "file error" that went away on retry).
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const r = await saveProfile(null, form);
    return NextResponse.json(r ?? { ok: false, message: "Something went wrong. Try again." });
  } catch {
    return NextResponse.json({ ok: false, retry: true, message: "Something went wrong. Try again." }, { status: 500 });
  }
}
