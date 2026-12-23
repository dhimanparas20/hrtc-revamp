// Who has each bus's seat map open right now. Only counts ever leave the server.
import "server-only";
import { z } from "zod";
import { key, run } from "./admin/keys";
import { getRedis, warnRedis } from "./redis";

/** The browser says it is still there this often. */
export const BEAT_MS = 20_000;
/** Missing two beats drops someone. */
const LIVE_MS = 45_000;

export const viewingSchema = z.object({
  date: z.iso.date(),
  service: z.string().regex(/^[\w-]{1,30}$/),
  visitor: z.uuid(),
  leave: z.boolean().optional(),
});

/** Members are "service|visitor". */
export function countByService(members: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const member of members) {
    const [service, visitor] = member.split("|");
    if (service && visitor) counts[service] = (counts[service] ?? 0) + 1;
  }
  return counts;
}

export async function setViewing({ date, service, visitor, leave }: z.infer<typeof viewingSchema>, now = Date.now()): Promise<null> {
  const redis = getRedis();
  if (!redis) return null;
  const name = key("viewing", date);
  const member = `${service}|${visitor}`;
  try {
    const p = redis.pipeline().zremrangebyscore(name, 0, now - LIVE_MS);
    if (leave) p.zrem(name, member);
    else p.zadd(name, now, member).pexpire(name, LIVE_MS);
    await run(p);
  } catch (error) {
    warnRedis(error);
  }
  return null;
}

/** Empty without Redis, so no number is shown rather than a guessed one. */
export async function getViewing(date: string, now = Date.now()): Promise<Record<string, number>> {
  try {
    return countByService((await getRedis()?.zrangebyscore(key("viewing", date), now - LIVE_MS, "+inf")) ?? []);
  } catch (error) {
    warnRedis(error);
    return {};
  }
}
