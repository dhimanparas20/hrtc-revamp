import { z } from "zod";
import { fromThisSite, respond } from "@/lib/api";
import { replyTo, vote } from "@/lib/alerts/store";
import { isContact, LIMITS } from "@/lib/alerts/types";
import { clientIp, hashIp } from "@/lib/request";

const reportId = z.uuid("This report is no longer listed.");
const voteBody = z.object({ action: z.enum(["confirm", "flag"]) });
const replyBody = z.object({
  contact: z.string().trim().max(LIMITS.contact).refine(isContact, "Enter a mobile number or email"),
  message: z.string().trim().min(LIMITS.textMin, "Write at least 10 characters").max(LIMITS.text),
}, "Check the form and try again.");

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return respond(req, { cacheControl: "no-store", scope: "vote" }, async () => {
    fromThisSite(req);
    await vote(reportId.parse(id), voteBody.parse(await req.json().catch(() => null)).action, hashIp(clientIp(req.headers)));
    return { ok: true };
  });
}

/** A private reply to a lost and found report. Only the admin sees it. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return respond(req, { cacheControl: "no-store", scope: "report" }, async () => {
    fromThisSite(req);
    const { contact, message } = replyBody.parse(await req.json().catch(() => null));
    await replyTo(reportId.parse(id), contact, message);
    return { ok: true };
  });
}
