import "server-only";
import Redis from "ioredis";

let client: Redis | null | undefined;
let lastWarning = 0;
let skipUntil = 0;

/** After a failure, requests skip Redis for this long instead of each waiting for a timeout. */
const COOL_DOWN_MS = 15_000;

/** Returns null when REDIS_URL is not set or Redis has just failed. Callers then use memory. */
export function getRedis(): Redis | null {
  return Date.now() < skipUntil ? null : connect();
}

export async function redisStatus(): Promise<"memory" | "redis" | "redis-unreachable"> {
  const redis = connect();
  if (!redis) return process.env.REDIS_URL?.trim() ? "redis-unreachable" : "memory";
  return redis.ping().then(() => "redis" as const, () => "redis-unreachable" as const);
}

function connect(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.REDIS_URL?.trim();
  if (!url) return (client = null);
  try {
    client = new Redis(url, {
      connectTimeout: 2_000,
      commandTimeout: 1_000,
      maxRetriesPerRequest: 1,
      retryStrategy: (attempt) => Math.min(attempt * 500, 15_000),
    });
    client.on("error", warnRedis);
  } catch (error) {
    warnRedis(error);
    client = null;
  }
  return client;
}

/** At most one line a minute, and never the URL, which holds the password. */
export function warnRedis(error: unknown): void {
  skipUntil = Date.now() + COOL_DOWN_MS;
  if (Date.now() - lastWarning < 60_000) return;
  lastWarning = Date.now();
  const reason = error instanceof Error ? (error as NodeJS.ErrnoException).code ?? error.name : "unknown";
  console.warn(`[cache] Redis unavailable (${reason}). Using memory.`);
}
