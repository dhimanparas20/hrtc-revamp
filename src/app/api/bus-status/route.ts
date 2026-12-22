import { z } from "zod";
import { respond } from "@/lib/api";
import { isIsoDate } from "@/lib/dates";
import { getServiceStatus } from "@/lib/hrtc/client";
import { SERVICE_PATTERN, TICKET_PATTERN } from "@/lib/hrtc/ticket-forms";

const body = z.discriminatedUnion("by", [
  z.object({ by: z.literal("ticket"), ticket: z.string().regex(TICKET_PATTERN, "Enter a valid ticket number.") }),
  z.object({
    by: z.literal("service"),
    service: z.string().regex(SERVICE_PATTERN, "Enter a valid service number."),
    date: z.string().refine(isIsoDate, "Choose a departure date."),
  }),
], "Enter your bus details.");

export function POST(req: Request) {
  return respond(req, { cacheControl: "no-store", scope: "lookup" }, async () =>
    getServiceStatus(body.parse(await req.json().catch(() => null))));
}
