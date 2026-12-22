import "server-only";
import { getRedis, warnRedis } from "./redis";
import { hashIp } from "./request";

const MINUTE_MS = 60_000;
const hits = new Map<string, { count: number; reset: number }>();

function countInMemory(key: string, now: number, windowMs: number): number {
  const entry = hits.get(key);
  if (!entry || entry.reset <= now) {
    if (hits.size > 5_000) hits.clear();
    hits.set(key, { count: 1, reset: now + windowMs });
    return 1;
  }
  return ++entry.count;
}

/** Shared across instances with Redis, otherwise counted per instance. */
export async function allow(scope: string, ip: string, limit: number, windowMs = MINUTE_MS, now = Date.now()): Promise<boolean> {
  const local = countInMemory(`${scope}:${ip}`, now, windowMs);
  const redis = getRedis();
  if (!redis) return local <= limit;
  try {
    const key = `hrtc:v1:rate:${scope}:${hashIp(ip)}:${Math.floor(now / windowMs)}`;
    const results = await redis.multi().incr(key).pexpire(key, windowMs * 2).exec();
    const count = Number(results?.[0]?.[1]);
    return (Number.isFinite(count) ? count : local) <= limit;
  } catch (error) {
    warnRedis(error);
    return local <= limit;
  }
}
