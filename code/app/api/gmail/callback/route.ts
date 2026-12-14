import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { exchangeCode, REPLY_SCOPE, saveGmailAccount } from "@/lib/gmail";

// Google sends the student back here after they allow (or refuse) sending.
// We check it's the same click, swap the code for a lasting token, save it
// locked, and go back to Settings with the result.
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/settings?gmail=${result}`, origin));
    res.cookies.delete({ name: "pp-gmail-state", path: "/api/gmail" });
    return res;
  };

  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", origin));
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return back("refused");
  const code = q.get("code");
  const state = q.get("state");
  if (!code || !state || state !== req.cookies.get("pp-gmail-state")?.value) return back("expired");

  try {
    const { refreshToken, email, scope } = await exchangeCode(code, origin);
    // The student can untick "send email" on Google's screen.
    if (!scope.includes("gmail.send")) return back("no-send");
    const replyAccess = scope.split(" ").includes(REPLY_SCOPE);
    await saveGmailAccount(user.id, email, refreshToken, replyAccess);
    return back(replyAccess ? "reply-alerts" : "connected");
  } catch (e) {
    console.error("Connecting Gmail failed:", e);
    return back("failed");
  }
}
