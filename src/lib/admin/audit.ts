import "server-only";
import { getRedis } from "../redis";
import { key, run } from "./keys";

export interface AuditEntry { t: number; action: string; detail: string }

const MAX_ENTRIES = 200;

export async function audit(action: string, detail = ""): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  const entry: AuditEntry = { t: Date.now(), action, detail };
  await run(redis.pipeline().lpush(key("audit"), JSON.stringify(entry)).ltrim(key("audit"), 0, MAX_ENTRIES - 1));
}
