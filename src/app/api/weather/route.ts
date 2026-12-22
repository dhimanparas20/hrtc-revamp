import { z } from "zod";
import { dateSchema, idSchema, respond } from "@/lib/api";
import { getWeather } from "@/lib/weather/client";

const query = z.object({ place: idSchema, date: dateSchema });

export function GET(req: Request) {
  return respond(req, { cacheControl: "public, max-age=600, s-maxage=1800", scope: "weather" }, async () => {
    const { place, date } = query.parse(Object.fromEntries(new URL(req.url).searchParams));
    return getWeather(place, date);
  });
}
