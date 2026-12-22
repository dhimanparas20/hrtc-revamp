import { z } from "zod";
import { dateSchema, idSchema, respond } from "@/lib/api";
import { searchServices } from "@/lib/hrtc/client";
import type { BusService } from "@/lib/hrtc/types";
import { planRoute } from "@/lib/route-map/plan";

const query = z.object({ from: idSchema, to: idSchema, date: dateSchema })
  .refine((q) => q.from !== q.to, "Choose two different places.");

export function GET(req: Request) {
  return respond(req, { cacheControl: "public, max-age=0, s-maxage=15" }, async () => {
    const q = query.parse(Object.fromEntries(new URL(req.url).searchParams));
    const result = await searchServices(q.from, q.to, q.date);
    const mapped = (s: BusService) => planRoute({ origin: s.origin, destination: s.destination, via: s.via, from: "", to: "" }) !== null;
    return { ...result, services: result.services.map((s) => ({ ...s, mapped: mapped(s) })) };
  });
}
