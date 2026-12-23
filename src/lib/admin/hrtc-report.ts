import "server-only";
import { addDays, todayInIndia } from "../dates";
import { PAGES, type HrtcPage, type ParseFailure } from "../hrtc/health-log";
import { getRedis } from "../redis";
import { key, run } from "./keys";

export interface HrtcDay { date: string; requests: number; ok: number; changed: number; averageMs: number | null }
export interface HrtcPageRow { page: string; ok: number; timeout: number; unavailable: number; changed: number }

type Hash = Record<string, string>;
const total = (h: Hash, result: string) => Object.entries(h).reduce((n, [field, value]) => n + (field.startsWith(`${result}:`) ? Number(value) : 0), 0);

/** An answer that could not be read counts as a failure, although HRTC did reply. */
export function summarise(date: string, h: Hash): HrtcDay {
  const changed = total(h, "changed");
  const answered = total(h, "ok");
  const timed = Number(h.timed ?? 0);
  return {
    date, changed, ok: Math.max(0, answered - changed), requests: answered + total(h, "timeout") + total(h, "unavailable"),
    averageMs: timed ? Math.round(Number(h.ms ?? 0) / timed) : null,
  };
}

export async function getHrtcReport(range: number): Promise<{ days: HrtcDay[]; pages: HrtcPageRow[]; failures: ParseFailure[] }> {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  const today = todayInIndia();
  const dates = Array.from({ length: range }, (_, i) => addDays(today, i - range + 1));
  const p = redis.pipeline();
  dates.forEach((d) => p.hgetall(key("hrtc", d)));
  p.lrange(key("hrtc-failures"), 0, -1);
  const out = await run(p);
  const lines = out.pop() as string[];
  const rows = out as Hash[];
  const at = (page: HrtcPage, result: string) => rows.reduce((n, h) => n + Number(h[`${result}:${page}`] ?? 0), 0);
  return {
    days: rows.map((h, i) => summarise(dates[i]!, h)),
    pages: (Object.keys(PAGES) as HrtcPage[]).map((page) => ({ page: PAGES[page], ok: Math.max(0, at(page, "ok") - at(page, "changed")), timeout: at(page, "timeout"), unavailable: at(page, "unavailable"), changed: at(page, "changed") }))
      .filter((r) => r.ok + r.timeout + r.unavailable + r.changed),
    failures: lines.map((l) => JSON.parse(l) as ParseFailure),
  };
}
