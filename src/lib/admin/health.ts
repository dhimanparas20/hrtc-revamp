import "server-only";
import { HRTC_CHECK, HRTC_HOME } from "../hrtc/urls";
import { getRedis } from "../redis";

export async function redisInfo() {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  const start = performance.now();
  await redis.ping();
  const latencyMs = Math.round(performance.now() - start);
  const [info, keys] = await Promise.all([redis.info(), redis.dbsize()]);
  const get = (name: string) => info.match(new RegExp(`^${name}:(.*)$`, "m"))?.[1]?.trim() ?? "";
  return {
    latencyMs, keys, version: get("redis_version"), usedMemory: Number(get("used_memory")), maxMemory: Number(get("maxmemory")),
    policy: get("maxmemory_policy"), uptimeS: Number(get("uptime_in_seconds")),
    persistent: get("aof_enabled") === "1" || Number(get("rdb_last_save_time")) > 0, tls: Boolean(process.env.REDIS_URL?.trim().startsWith("rediss:")),
  };
}

export async function checkHrtc(): Promise<{ ok: boolean; ms: number }> {
  const start = performance.now();
  const ok = await fetch(HRTC_HOME, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8_000) }).then(async (r) => r.ok && !(await r.text()).includes(HRTC_CHECK), () => false);
  return { ok, ms: Math.round(performance.now() - start) };
}
