import { getViewer } from "@/lib/data";
import { replyNotices, syncPitchReplies } from "@/lib/pip-replies-server";

export const maxDuration = 60;

export async function POST(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  if (!host || request.headers.get("origin") !== `${url.protocol}//${host}`) return new Response(null, { status: 403 });
  const viewer = await getViewer();
  if (!viewer) return new Response(null, { status: 401 });
  const after = url.searchParams.get("after");
  if (after && !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(after)) return new Response(null, { status: 400 });
  let next = after;
  let delayed = false;
  let replies: Awaited<ReturnType<typeof replyNotices>> = [];
  if (viewer.student?.notify?.replies !== false) {
    try {
      next = await syncPitchReplies(viewer.userId, after);
    } catch {
      delayed = true;
    }
    replies = await replyNotices(viewer.userId);
  }
  return Response.json({ userId: viewer.userId, replies, next, delayed }, { headers: { "Cache-Control": "private, no-store" } });
}
