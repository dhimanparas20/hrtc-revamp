import { z } from "zod";
import { respond } from "@/lib/api";
import { RequestError } from "@/lib/request-error";
import { getRouteMap } from "@/lib/route-map/client";

const name = z.string().min(1).max(80);
const query = z.object({ origin: name, destination: name, from: name, to: name, via: z.string().max(200) });

export function GET(req: Request) {
  return respond(req, { cacheControl: "public, max-age=0, s-maxage=60", scope: "map" }, async () => {
    const map = await getRouteMap(query.parse(Object.fromEntries(new URL(req.url).searchParams)));
    if (!map) throw new RequestError(404, "There is not enough information to draw this route.");
    return map;
  });
}
