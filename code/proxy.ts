import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Runs before a page loads. It keeps the Supabase sign-in cookie fresh,
// so a student stays signed in. (In Next.js 16 this file is called proxy.ts;
// older versions called it middleware.ts.)
//
// Speed: running this costs a trip to the server before the page itself
// (about 0.2 s from India). So after a check it leaves a small "pp-fresh"
// cookie that lasts until a few minutes before the sign-in token runs out.
// While that cookie is there, the matcher at the bottom skips this file and
// pages load straight away. Once it's gone (about once an hour), this runs
// again and renews the token. Pages never see a token that has run out, so
// they never try to renew it themselves (they can't save cookies).
const FRESH = "pp-fresh";
// Stop trusting the token 5 minutes before it runs out.
const MARGIN_S = 5 * 60;
// 7 Dec (Aarryan): the app is for signed-in students only. Someone who isn't
// signed in and opens an app link goes straight to sign-in.
// Public pages for other people stay open: business pages (/p/...), team
// links (/team/...), the deck, the tour pictures, sign-in and privacy.
const APP = /^\/(home|opportunities|pipeline|clients|pitch|search|results|map|profile|settings|tracker|joined|onboarding)(\/|$)/;

export async function proxy(request: NextRequest) {
  // If Supabase sends the sign-in link to the wrong page (for example the
  // home page, when this address isn't in its allowed list), pass the code
  // on to the page that finishes signing in.
  // (Google's Connect Gmail answer also carries a code: that one is left alone.)
  const code = request.nextUrl.searchParams.get("code");
  if (code && request.nextUrl.pathname !== "/auth/callback" && request.nextUrl.pathname !== "/api/gmail/callback") {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  // Without the Supabase address and key (for example a deploy made before
  // they were added in Vercel), skip the sign-in check instead of crashing
  // every page with "Internal Server Error".
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    console.error("Supabase address or publishable key is missing: check the Vercel environment variables.");
    if (request.nextUrl.pathname === "/") return NextResponse.redirect(new URL("/welcome", request.url));
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Refreshes the session if it has run out (or is about to). getClaims()
  // checks the token locally, so this doesn't add a trip to Supabase.
  // If Supabase can't be reached (wrong address, paused project), carry on signed out instead of crashing.
  const failed = { claims: null, failed: true } as const;
  const data = await supabase.auth
    .getClaims()
    .then((r) => r.data ?? { claims: null })
    .catch((e) => {
      console.error("Supabase sign-in check failed:", e);
      return failed;
    });

  // The home address opens the app for a signed-in student and the welcome
  // screen for everyone else. The redirect keeps any renewed sign-in cookie.
  if (request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = data.claims ? "/home" : "/welcome";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    response = redirect;
  }

  // Not signed in and opening an app link: straight to sign-in, and back to
  // the same page afterwards (the "pp-next" note, read by auth/callback).
  // (If Supabase couldn't be reached, carry on: the page checks again.)
  if (!data.claims && !("failed" in data) && APP.test(request.nextUrl.pathname)) {
    const redirect = NextResponse.redirect(new URL("/sign-in", request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    redirect.cookies.set("pp-next", (request.nextUrl.pathname + request.nextUrl.search).slice(0, 400), { maxAge: 30 * 60, path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return redirect;
  }

  // How long pages can skip this check: while signed in, until 5 minutes
  // before the token runs out. Signed out, never (so the app screens above
  // always send them to the welcome page).
  const exp = typeof data.claims?.exp === "number" ? data.claims.exp : null;
  const seconds = exp ? Math.floor(exp - Date.now() / 1000 - MARGIN_S) : 0;
  if (seconds > 30) {
    response.cookies.set(FRESH, "1", { maxAge: seconds, path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  }
  return response;
}

export const config = {
  matcher: [
    // The home address always runs this, to pick Home or Welcome.
    "/",
    // A sign-in code that landed on the wrong page.
    { source: "/((?!auth/callback|api/gmail/callback|_next/static|_next/image).*)", has: [{ type: "query", key: "code" }] },
    // Every other page, only while the sign-in hasn't been checked lately
    // (no "pp-fresh" cookie). Static files, images and the public company
    // pages never need it.
    {
      source: "/((?!_next/static|_next/image|favicon.ico|p/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|js|html|mp4|mp3)$).*)",
      missing: [{ type: "cookie", key: "pp-fresh" }],
    },
  ],
};
