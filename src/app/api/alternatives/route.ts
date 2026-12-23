import { z } from "zod";
import { dateSchema, idSchema, respond } from "@/lib/api";
import { connect, hubsFor, inTurns, nearbyDays, type Connection, type OpenDay } from "@/lib/connections";
import { addDays, BOOKING_WINDOW_DAYS, indiaLocal, todayInIndia } from "@/lib/dates";
import { getOrigins, getTimetable } from "@/lib/hrtc/client";
import type { Place } from "@/lib/hrtc/types";

const query = z.object({ from: idSchema, to: idSchema, date: dateSchema, kind: z.enum(["days", "hubs"]) })
  .refine((q) => q.from !== q.to, "Choose two different places.");
const AT_ONCE = 3;

/** Other days, or a change of bus, for a search that found nothing. Uses the timetable, which is cached for hours. */
export function GET(req: Request) {
  return respond(req, { cacheControl: "public, max-age=0, s-maxage=600", scope: "map" }, async () => {
    const { from, to, date, kind } = query.parse(Object.fromEntries(new URL(req.url).searchParams));
    // One failed request only drops that option.
    const buses = (a: string, b: string, day: string) => getTimetable(a, b, day).then((r) => r.services.filter((s) => s.booking), () => null);
    const today = todayInIndia();
    if (kind === "days") {
      const days = nearbyDays(date, today, addDays(today, BOOKING_WINDOW_DAYS));
      const found = await inTurns(days, AT_ONCE, async (day): Promise<OpenDay | null> => {
        const list = await buses(from, to, day);
        return list && { date: day, buses: list.length };
      });
      const known = found.filter((d) => d !== null);
      return { checked: known.length, days: known.filter((d) => d.buses > 0).slice(0, 4).sort((a, b) => a.date.localeCompare(b.date)) };
    }
    const names = new Map((await getOrigins()).map((p) => [p.id, p]));
    const place = (id: string): Place => names.get(id) ?? { id, name: "" };
    const [hour, minute] = indiaLocal(Date.now()).slice(11).split(":").map(Number);
    const after = date === today ? hour! * 60 + minute! : 0;
    const connections = await inTurns(hubsFor(place(from), place(to)), AT_ONCE, async (hub): Promise<Connection | null> => {
      const first = await buses(from, hub.id, date);
      if (!first?.length) return null;
      const second = await buses(hub.id, to, date);
      return second ? connect(hub, first, second, after) : null;
    });
    return { connections: connections.filter((c) => c !== null).sort((a, b) => a.totalMinutes - b.totalMinutes).slice(0, 3) };
  });
}
