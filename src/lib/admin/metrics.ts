import "server-only";
import { todayInIndia } from "../dates";
import { getRedis, warnRedis } from "../redis";
import { key, later, TOTALS_TTL_S } from "./keys";

export interface ErrorEntry { t: number; area: string; code: string; message: string }

const MAX_ERRORS = 200;

/** Adds to today's server counters. */
export function count(field: string, error?: Omit<ErrorEntry, "t">): void {
  later(async () => {
    const redis = getRedis();
    if (!redis) return;
    try {
      const day = key("day", todayInIndia());
      const pipeline = redis.pipeline().hincrby(day, field, 1).expire(day, TOTALS_TTL_S);
      if (error) pipeline.lpush(key("errors"), JSON.stringify({ t: Date.now(), ...error })).ltrim(key("errors"), 0, MAX_ERRORS - 1);
      await pipeline.exec();
    } catch (e) {
      warnRedis(e);
    }
  });
}
