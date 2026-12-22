import "server-only";
import { createHash } from "node:crypto";
import { getRedis, warnRedis } from "./redis";

const WINDOW_MS = 60_000;
const hits = new Map<string, { count: number; reset: number }>();

function countInMemory(key: string, now: number): number {
  const entry = hits.get(key);
  if (!entry || entry.reset <= now) {
    if (hits.size > 5_000) hits.clear();
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return 1;
  }
  return ++entry.count;
}

/** Shared across instances with Redis, otherwise counted per instance. */
export async function allow(scope: string, ip: string, limit: number, now = Date.now()): Promise<boolean> {
  const local = countInMemory(`${scope}:${ip}`, now);
  const redis = getRedis();
  if (!redis) return local <= limit;
  try {
    const id = createHash("sha256").update(ip).digest("hex").slice(0, 24);
    const key = `hrtc:v1:rate:${scope}:${id}:${Math.floor(now / WINDOW_MS)}`;
    const results = await redis.multi().incr(key).pexpire(key, WINDOW_MS * 2).exec();
    const count = Number(results?.[0]?.[1]);
    return (Number.isFinite(count) ? count : local) <= limit;
  } catch (error) {
    warnRedis(error);
    return local <= limit;
  }
}
