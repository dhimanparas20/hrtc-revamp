import { redisStatus } from "@/lib/redis";

export const dynamic = "force-dynamic";

/** Redis is optional, so losing it never marks the app unhealthy. */
export async function GET() {
  return Response.json({ status: "ok", cache: await redisStatus() }, { headers: { "Cache-Control": "no-store" } });
}
