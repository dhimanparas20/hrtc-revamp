import { z } from "zod";
import { dateSchema, idSchema, respond } from "@/lib/api";
import { searchServices } from "@/lib/hrtc/client";

const query = z.object({ from: idSchema, to: idSchema, date: dateSchema })
  .refine((q) => q.from !== q.to, "Choose two different places.");

export function GET(req: Request) {
  return respond(req, { cacheControl: "public, max-age=0, s-maxage=15" }, async () => {
    const q = query.parse(Object.fromEntries(new URL(req.url).searchParams));
    return searchServices(q.from, q.to, q.date);
  });
}
