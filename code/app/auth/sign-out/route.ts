import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// After signing out you land on the welcome page (6 Dec, Aarryan), and can sign in from there.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const res = NextResponse.redirect(new URL("/welcome", request.url), { status: 303 });
  // Forget "signed in lately" so the next app screen checks again (proxy.ts).
  res.cookies.delete("pp-fresh");
  return res;
}
