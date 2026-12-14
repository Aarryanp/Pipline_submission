import { getSessionUser } from "@/lib/auth";
import { hasPush } from "@/lib/push";
import { removePushSub, savePushSub } from "@/lib/push-server";

// Settings > Phone alerts. POST saves this phone's push address for the
// signed-in student; DELETE forgets it.
const sameSite = (request: Request) => {
  const url = new URL(request.url);
  return request.headers.get("origin") === `${url.protocol}//${request.headers.get("host")}`;
};

type Body = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
const isPushUrl = (s: unknown): s is string => typeof s === "string" && s.length < 1000 && /^https:\/\//.test(s);

export async function POST(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 });
  const user = await getSessionUser();
  if (!user) return Response.json({ ok: false, message: "Sign in first." }, { status: 401 });
  if (!hasPush()) return Response.json({ ok: false, message: "Phone alerts aren't switched on for Pipline yet." }, { status: 503 });
  const b = (await request.json().catch(() => ({}))) as Body;
  const { p256dh, auth } = b.keys ?? {};
  if (!isPushUrl(b.endpoint) || typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 200 || auth.length > 100)
    return Response.json({ ok: false, message: "That didn't work. Try again." }, { status: 400 });
  const ok = await savePushSub(user.id, { endpoint: b.endpoint, p256dh, auth });
  return Response.json(ok ? { ok } : { ok, message: "Couldn't save. Try again in a minute." }, { status: ok ? 200 : 500 });
}

export async function DELETE(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 });
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as Body;
  if (isPushUrl(b.endpoint)) await removePushSub(user.id, b.endpoint);
  return Response.json({ ok: true });
}
