import "server-only";
import { key, run } from "../admin/keys";
import { cached, type CachePolicy } from "../cache";
import { addDays, todayInIndia } from "../dates";
import { getOrigins } from "../hrtc/client";
import type { Place } from "../hrtc/types";
import { getRedis } from "../redis";
import { ROUTES, townName } from "../routes";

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
  const [now, week] = (await run(redis.pipeline().zrevrange(days[0]!, 0, 19).zunion(days.length, ...days, "WITHSCORES"))) as [string[], string[]];
  const stops = new Map((await getOrigins()).map((p) => [p.id, p]));
  const routes = (pairs: string[]) => pairs.flatMap((pair): PopularRoute[] => {
    const [from, to] = pair.split(":").map((id) => stops.get(id));
    return from && to ? [{ from, to }] : [];
  });
  const current = routes(now).slice(0, SHOWN);
  if (current.length >= ENOUGH_TODAY) return { today: true, routes: current };
  const weekly: [string, number][] = [];
  for (let i = 0; i < week.length; i += 2) weekly.push([week[i]!, Number(week[i + 1])]);
  const all = [...current, ...routes(weekly.sort((a, b) => b[1] - a[1]).map(([pair]) => pair)), ...FALLBACK];
  const unique = new Map(all.map((r) => [`${r.from.id}:${r.to.id}`, r]));
  return { today: false, routes: [...unique.values()].slice(0, SHOWN) };
}

export async function getPopular(): Promise<{ today: boolean; routes: (PopularRoute & { label: string })[] }> {
  const { today, routes } = await cached("popular", POLICY, load).catch(() => ({ today: false, routes: FALLBACK.slice(0, SHOWN) }));
  return { today, routes: routes.map((r) => ({ ...r, label: `${townName(r.from)} to ${townName(r.to)}` })) };
}
