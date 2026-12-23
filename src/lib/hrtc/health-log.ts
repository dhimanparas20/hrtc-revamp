import "server-only";
import { key, later, run, TOTALS_TTL_S } from "../admin/keys";
import { todayInIndia } from "../dates";
import { getRedis, warnRedis } from "../redis";

/** Kinds of page HRTC is asked for. */
export const PAGES = {
  origins: "Starting stops", destinations: "Destinations", services: "Bus list", boarding: "Boarding points",
  layout: "Seat map", ticket: "Ticket lookup", status: "Bus status",
} as const;
export type HrtcPage = keyof typeof PAGES;
export type HrtcResult = "ok" | "timeout" | "unavailable";

export interface ParseFailure { t: number; page: HrtcPage; message: string }
const MAX_FAILURES = 100;

/** One answer, or lack of one, from HRTC. */
export function logHrtc(page: HrtcPage, result: HrtcResult, ms: number): void {
  write((p, day) => p.hincrby(day, `${result}:${page}`, 1).hincrby(day, "ms", Math.round(ms)).hincrby(day, "timed", 1));
}

/** HRTC answered, but with a page the parsers do not know. `message` is our own text, never HRTC's page. */
export function logParseFailure(page: HrtcPage, message: string): void {
  const entry: ParseFailure = { t: Date.now(), page, message: message.slice(0, 200) };
  write((p, day) => p.hincrby(day, `changed:${page}`, 1).lpush(key("hrtc-failures"), JSON.stringify(entry)).ltrim(key("hrtc-failures"), 0, MAX_FAILURES - 1));
}

type Pipeline = ReturnType<NonNullable<ReturnType<typeof getRedis>>["pipeline"]>;

function write(add: (p: Pipeline, day: string) => Pipeline): void {
  later(async () => {
    const redis = getRedis();
    if (!redis) return;
    try {
      const day = key("hrtc", todayInIndia());
      await run(add(redis.pipeline(), day).expire(day, TOTALS_TTL_S));
    } catch (error) {
      warnRedis(error);
    }
  });
}
