import "server-only";
import { z } from "zod";
import { cached, type CachePolicy } from "../cache";
import { allow } from "../rate-limit";
import { SITE_URL } from "../seo";
import { decodeLine, encodeLine, planRoute, simplify, type RouteInput, type RouteMapData } from "./plan";

const ROUTER = "https://routing.openstreetmap.de/routed-car/route/v1/driving";
const DAY = 86_400_000;
/** Roads rarely change, and the free road service must not be asked twice for the same line. */
const ROAD: CachePolicy = { freshMs: 30 * DAY, staleMs: 60 * DAY };
const WAIT_MS = 5_000;

const reply = z.object({ code: z.literal("Ok"), routes: z.array(z.object({ geometry: z.string().min(1), distance: z.number().positive() })).min(1) });

/** The road service allows one request a second in total, so all visitors share one queue. */
async function takeTurn(): Promise<void> {
  const until = Date.now() + WAIT_MS;
  while (!(await allow("road-service", "all", 1, 1_000))) {
    if (Date.now() > until) throw new Error("Road service queue is full");
    await new Promise((resolve) => setTimeout(resolve, 200 + Math.random() * 300));
  }
}

/** Null when HRTC's note names too few known towns. Only town positions are sent out, never anything about the visitor. */
export async function getRouteMap(input: RouteInput): Promise<RouteMapData | null> {
  const plan = planRoute(input);
  if (!plan) return null;
  const path = plan.stops.map(({ at: [latitude, longitude] }) => `${longitude},${latitude}`).join(";");
  try {
    const road = await cached(`road:${path}`, ROAD, async () => {
      await takeTurn();
      const res = await fetch(`${ROUTER}/${path}?overview=full&geometries=polyline&steps=false`, {
        cache: "no-store", signal: AbortSignal.timeout(8_000),
        headers: { "User-Agent": `PahadiBus/1.0 (+${SITE_URL})`, Referer: `${SITE_URL}/` },
      });
      if (!res.ok) throw new Error(`Road service responded with status ${res.status}`);
      const { routes: [route] } = reply.parse(await res.json());
      return { line: encodeLine(simplify(decodeLine(route!.geometry))), km: Math.round(route!.distance / 1000) };
    });
    return { ...plan, ...road };
  } catch (error) {
    console.warn("[route-map]", error instanceof Error ? error.message : "Road service failed");
    return { ...plan, line: null, km: null };
  }
}
