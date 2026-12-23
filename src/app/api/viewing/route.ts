import { dateSchema, fromThisSite, respond } from "@/lib/api";
import { getViewing, setViewing, viewingSchema } from "@/lib/viewing";

const options = { cacheControl: "no-store", scope: "viewing" } as const;

export function GET(req: Request) {
  return respond(req, options, async () => getViewing(dateSchema.parse(new URL(req.url).searchParams.get("date"))));
}

export function POST(req: Request) {
  return respond(req, options, async () => {
    fromThisSite(req);
    const body = viewingSchema.parse(await req.json().catch(() => null));
    dateSchema.parse(body.date);
    return setViewing(body);
  });
}
