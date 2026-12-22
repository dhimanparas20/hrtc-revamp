import { allow } from "@/lib/rate-limit";
import { redisStatus } from "@/lib/redis";
import { clientIp } from "@/lib/request";

export const dynamic = "force-dynamic";

/** Redis is optional, so losing it never marks the app unhealthy. */
export async function GET(req: Request) {
  if (!(await allow("health", clientIp(req.headers), 60))) return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
  return Response.json({ status: "ok", cache: await redisStatus() }, { headers: { "Cache-Control": "no-store" } });
}
