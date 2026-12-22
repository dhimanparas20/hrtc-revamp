import { fromThisSite, respond } from "@/lib/api";
import { getPublicKey, subscribe, unsubscribe } from "@/lib/push/store";
import { subscribeSchema, unsubscribeSchema } from "@/lib/push/types";

const options = { cacheControl: "no-store", scope: "push" } as const;
const body = (req: Request) => req.json().catch(() => null);

export function GET(req: Request) {
  return respond(req, options, async () => ({ key: await getPublicKey() }));
}

export function POST(req: Request) {
  return respond(req, options, async () => {
    fromThisSite(req);
    await subscribe(subscribeSchema.parse(await body(req)));
    return { ok: true };
  });
}

export function DELETE(req: Request) {
  return respond(req, options, async () => {
    fromThisSite(req);
    await unsubscribe(unsubscribeSchema.parse(await body(req)).endpoint);
    return { ok: true };
  });
}
