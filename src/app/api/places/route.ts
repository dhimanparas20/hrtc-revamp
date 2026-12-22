import { respond } from "@/lib/api";
import { getOrigins } from "@/lib/hrtc/client";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond(req, { cacheControl: "public, max-age=3600, s-maxage=43200, stale-while-revalidate=86400" }, getOrigins);
}
