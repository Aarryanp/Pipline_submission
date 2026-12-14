import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The sign-in link (or Google) lands here. It swaps the one-time code for a
// sign-in cookie. New students go to onboarding; returning ones to their leads.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const { data: student } = await supabase.from("students").select("id").eq("id", data.user.id).maybeSingle();
      // Came from a link to an app page (proxy.ts left "pp-next"): back to
      // that page. New students set up first.
      const next = request.cookies.get("pp-next")?.value ?? "";
      const back = /^\/(?!\/)[\w\-/?=&%.:+,~]*$/.test(next) ? next : "/home";
      const res = NextResponse.redirect(`${origin}${student ? back : "/onboarding"}`);
      res.cookies.delete("pp-next");
      // A one-minute note for the next page: "you just signed in", so it opens
      // with the curtain lifting instead of appearing all at once (6 Dec).
      res.cookies.set("pp-arrive", "1", { maxAge: 60, path: "/", sameSite: "lax" });
      return res;
    }
  }
  return NextResponse.redirect(`${origin}/sign-in?error=link`);
}
