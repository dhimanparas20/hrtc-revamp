import { getVisitorStats } from "@/lib/analytics/stats";
import { respond } from "@/lib/api";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return respond(req, { cacheControl: "no-store", scope: "stats" }, getVisitorStats);
}
