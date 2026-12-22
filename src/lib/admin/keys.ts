import "server-only";
import type { ChainableCommander, Redis } from "ioredis";
import { after } from "next/server";

/** Separate from the cache prefix, so clearing the cache never touches analytics. */
export const ADMIN_PREFIX = "hrtc:a1:";
export const key = (...parts: (string | number)[]) => ADMIN_PREFIX + parts.join(":");

const DAY_S = 86_400;
/** Daily totals hold no visitor IDs, so they are kept long enough to compare two 90-day periods. */
export const TOTALS_TTL_S = 190 * DAY_S;
export const VISITOR_TTL_S = 90 * DAY_S;

/** Runs a pipeline and throws the first error in it. */
export async function run(pipeline: ChainableCommander): Promise<unknown[]> {
  const results = (await pipeline.exec()) ?? [];
  return results.map(([error, value]) => {
    if (error) throw error;
    return value;
  });
}

/** Walks matching keys without blocking Redis. Stops at `max`. */
export async function scan(redis: Redis, match: string, max = 20_000): Promise<string[]> {
  const found = new Set<string>();
  let cursor = "0";
  do {
    const [next, batch] = await redis.scan(cursor, "MATCH", match, "COUNT", 500);
    batch.forEach((k) => found.add(k));
    cursor = next;
  } while (cursor !== "0" && found.size < max);
  return [...found];
}

export async function unlink(redis: Redis, keys: string[]): Promise<number> {
  let removed = 0;
  for (let i = 0; i < keys.length; i += 500) removed += await redis.unlink(...keys.slice(i, i + 500));
  return removed;
}

/** Runs after the response, so visitors never wait for it. */
export function later(work: () => Promise<unknown>): void {
  const safe = () => work().catch((error) => console.warn("[admin] background write failed:", error instanceof Error ? error.name : "unknown"));
  try {
    after(safe);
  } catch {
    void safe(); // Outside a request.
  }
}
