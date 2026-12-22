import { z } from "zod";
import { fromThisSite, respond } from "@/lib/api";
import { saveFeedback } from "@/lib/feedback/store";
import { FEEDBACK_LIMITS, KIND_IDS } from "@/lib/feedback/types";
import { clientIp } from "@/lib/request";

const body = z.object({
  kind: z.enum(KIND_IDS), name: z.string().max(FEEDBACK_LIMITS.name), email: z.string().max(FEEDBACK_LIMITS.email), text: z.string().max(FEEDBACK_LIMITS.text),
  // Hidden in the form. Only bots fill it in.
  website: z.literal("").optional(),
}, "Check the form and try again.");

export function POST(req: Request) {
  return respond(req, { cacheControl: "no-store", scope: "feedback" }, async () => {
    fromThisSite(req);
    await saveFeedback(body.parse(await req.json().catch(() => null)), clientIp(req.headers));
    return { ok: true };
  });
}
