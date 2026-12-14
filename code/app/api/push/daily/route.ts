import { dailyPush } from "@/lib/push-server";

// The daily phone alerts. Vercel's scheduler calls this once a day (see
// vercel.json, 9:00 AM India time) with the CRON_SECRET it was given.
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  return Response.json(await dailyPush());
}
