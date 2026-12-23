import "server-only";
import { key, run } from "../admin/keys";
import { todayInIndia } from "../dates";
import { getRedis, warnRedis } from "../redis";

export interface VisitorStats { online: number; today: number }

/**
 * Counts only, safe to show anyone. Today's only goes up, until the date changes in India.
 * Null without Redis, so nothing is made up.
 */
export async function getVisitorStats(): Promise<VisitorStats | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const [online, today] = (await run(
      redis.pipeline().zcount(key("seen"), Date.now() - 5 * 60_000, "+inf").pfcount(key("visitors", todayInIndia())),
    )) as [number, number];
    return { online, today };
  } catch (error) {
    warnRedis(error);
    return null;
  }
}
