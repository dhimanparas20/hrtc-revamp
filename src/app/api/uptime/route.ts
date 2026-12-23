import { respond } from "@/lib/api";
import { alertDue, checkIfDue } from "@/lib/uptime/checks";

export const dynamic = "force-dynamic";

/** Safe to call by anyone: a check runs only when one is due. The GitHub monitor adds ?monitor=1. */
export function GET(req: Request) {
  return respond(req, { cacheControl: "no-store", scope: "stats" }, async () => {
    const check = await checkIfDue();
    const monitor = new URL(req.url).searchParams.get("monitor") === "1";
    return { status: "ok", checked: check !== null, check, alert: monitor && (await alertDue()) };
  });
}
