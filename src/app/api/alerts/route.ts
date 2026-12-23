import { z } from "zod";
import { fromThisSite, respond } from "@/lib/api";
import { createReport, getFeed } from "@/lib/alerts/store";
import { CATEGORY_IDS, LIMITS } from "@/lib/alerts/types";
import { later } from "@/lib/admin/keys";
import { clientIp } from "@/lib/request";
import { checkIfDue } from "@/lib/uptime/checks";

const id = z.union([z.literal(""), z.string().regex(/^\d{1,20}$/)]);
const body = z.object({
  category: z.enum(CATEGORY_IDS, "Choose what happened"),
  kind: z.enum(["", "lost", "found"]),
  bus: z.string().max(LIMITS.bus), from: id, to: id, place: z.string().max(LIMITS.place),
  when: z.string().max(16), text: z.string().max(LIMITS.text), contact: z.string().max(LIMITS.contact),
  // Hidden in the form. Only bots fill it in.
  website: z.literal("").optional(),
}, "Check the form and try again.");

export function GET(req: Request) {
  // Every open page asks for alerts, so visitors keep the status page current. The check runs after the reply.
  later(checkIfDue);
  return respond(req, { cacheControl: "public, max-age=0, s-maxage=15", scope: "alerts" }, getFeed);
}

export function POST(req: Request) {
  return respond(req, { cacheControl: "no-store", scope: "report" }, async () => {
    fromThisSite(req);
    return createReport(body.parse(await req.json().catch(() => null)), clientIp(req.headers));
  });
}
