import "server-only";
import { key, run } from "../admin/keys";
import { cached, type CachePolicy } from "../cache";
import { addDays, todayInIndia } from "../dates";
import { getOrigins } from "../hrtc/client";
import type { Place } from "../hrtc/types";
import { getRedis } from "../redis";
import { rankRoutes, ROUTES, townKey } from "../routes";

export interface PopularRoute { from: Place; to: Place }
export interface Popular { today: boolean; routes: PopularRoute[] }

const SHOWN = 5;
/** Fewer than this today, and the last week is used as well. */
const ENOUGH_TODAY = 3;
const POLICY: CachePolicy = { freshMs: 5 * 60_000, staleMs: 60 * 60_000 };
const FALLBACK: PopularRoute[] = ROUTES.map(({ from, to }) => ({ from, to }));

/** Ranked by how many people searched a route and found buses. Repeat searches by one person count once a day. */
async function load(): Promise<Popular> {
  const redis = getRedis();
  if (!redis) return { today: false, routes: FALLBACK.slice(0, SHOWN) };
  const today = todayInIndia();
  const days = Array.from({ length: 7 }, (_, i) => key("top", "pair", addDays(today, -i)));
  const [now, week] = (await run(redis.pipeline().zrevrange(days[0]!, 0, 49, "WITHSCORES").zunion(days.length, ...days, "WITHSCORES"))) as [string[], string[]];
  const stops = new Map((await getOrigins()).map((p) => [p.id, p]));
  // Redis replies with pair, score, pair, score.
  const ranked = (reply: string[]) => rankRoutes(reply.flatMap((pair, i) => {
    if (i % 2) return [];
    const [from, to] = pair.split(":").map((id) => stops.get(id));
    return from && to ? [{ from, to, score: Number(reply[i + 1]) }] : [];
  }));
  const current = ranked(now).slice(0, SHOWN);
  if (current.length >= ENOUGH_TODAY) return { today: true, routes: current };
  // Today's routes stay first. Scores of zero keep that order.
  const all = [...current, ...ranked(week), ...FALLBACK].map(({ from, to }) => ({ from, to, score: 0 }));
  return { today: false, routes: rankRoutes(all).slice(0, SHOWN) };
}

export async function getPopular(): Promise<{ today: boolean; routes: (PopularRoute & { label: string })[] }> {
  const { today, routes } = await cached("popular:towns", POLICY, load).catch(() => ({ today: false, routes: FALLBACK.slice(0, SHOWN) }));
  return { today, routes: routes.map((r) => ({ ...r, label: `${townKey(r.from)} to ${townKey(r.to)}` })) };
}
