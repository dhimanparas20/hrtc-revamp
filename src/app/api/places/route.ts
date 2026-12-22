import { respond } from "@/lib/api";
import { getOrigins } from "@/lib/hrtc/client";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond(req, { cacheControl: "public, max-age=300, s-maxage=300, stale-while-revalidate=600" }, getOrigins);
}
