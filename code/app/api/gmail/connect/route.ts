import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { consentUrl, gmailConfigured } from "@/lib/gmail";

// Settings > Connect Gmail opens this. It sends the student to Google's
// "allow Pipline to send email" screen. A random "state" goes along in a
// short cookie, so the answer that comes back is known to be for this click.
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", origin));
  if (!gmailConfigured()) return NextResponse.redirect(new URL("/settings?gmail=not-set-up", origin));

  const state = randomBytes(16).toString("base64url");
  const res = NextResponse.redirect(consentUrl(origin, state, user.email, req.nextUrl.searchParams.get("replies") === "1"));
  res.cookies.set("pp-gmail-state", state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https"), maxAge: 600, path: "/api/gmail" });
  return res;
}
