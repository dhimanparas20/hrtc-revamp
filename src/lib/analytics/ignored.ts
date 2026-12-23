import "server-only";
import { audit } from "../admin/audit";
import { key } from "../admin/keys";
import { getRedis } from "../redis";

/** Random IDs of the admin's own browsers. Nothing they do is recorded. */
const NAME = key("ignored");

function db() {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  return redis;
}

export const isIgnored = async (v: string) => (await db().sismember(NAME, v)) === 1;
export const listIgnored = async () => (await db().smembers(NAME)).sort();

export async function setIgnored(v: string, on: boolean): Promise<void> {
  await (on ? db().sadd(NAME, v) : db().srem(NAME, v));
  await audit(on ? "Stopped counting a browser" : "Counting a browser again", v.slice(0, 8));
}
