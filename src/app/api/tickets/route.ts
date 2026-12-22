import { z } from "zod";
import { respond } from "@/lib/api";
import { findTicket } from "@/lib/hrtc/client";
import { MOBILE_PATTERN, TICKET_PATTERN } from "@/lib/hrtc/ticket-forms";

const body = z.object({
  ticket: z.string("Enter your ticket number.").regex(TICKET_PATTERN, "Enter a valid ticket number."),
  mobile: z.string("Enter your mobile number.").regex(MOBILE_PATTERN, "Enter a 10-digit Indian mobile number."),
}, "Enter your ticket details.");

/** POST, so ticket and mobile numbers stay out of URLs and access logs. */
export function POST(req: Request) {
  return respond(req, { cacheControl: "no-store", scope: "lookup" }, async () => {
    const { ticket, mobile } = body.parse(await req.json().catch(() => null));
    return findTicket(ticket, mobile);
  });
}
