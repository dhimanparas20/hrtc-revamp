import { later } from "@/lib/admin/keys";
import { eventSchema } from "@/lib/analytics/events";
import { record } from "@/lib/analytics/record";
import { allow } from "@/lib/rate-limit";
import { clientContext, clientIp } from "@/lib/request";

const MAX_BODY = 1_000;
const done = (status = 204) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return done(403);
  const { isBot, ...context } = clientContext(req.headers);
  if (isBot) return done();
  if (!(await allow("track", clientIp(req.headers), 120))) return done(429);
  const text = await req.text();
  if (text.length > MAX_BODY) return done(413);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return done(400);
  }
  const event = eventSchema.safeParse(json);
  if (!event.success) return done(400);
  later(() => record(event.data, context));
  return done();
}
