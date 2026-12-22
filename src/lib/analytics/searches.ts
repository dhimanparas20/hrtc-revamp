import "server-only";
import { key, run } from "../admin/keys";
import { addDays, todayInIndia } from "../dates";
import { getRedis } from "../redis";
import type { Activity } from "./events";
import { rank, sum, type Range, type Ranked } from "./read";
import type { Dimension } from "./record";

export interface RouteStats { route: string; searches: number; before: number; people: number; empty: number; seats: number; pay: number }

export interface SearchReport {
  days: { date: string; searches: number }[];
  searches: number;
  before: number;
  people: number;
  empty: number;
  failed: number;
  routes: RouteStats[];
  hours: number[];
  weekdays: Ranked[];
  top: Record<"from" | "to" | "travel" | "lead", Ranked[]>;
}

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ROUTE_FIELDS = ["route", "people", "empty", "route-seats", "route-pay"] as const satisfies Dimension[];
const LISTS = ["from", "to", "travel", "lead"] as const satisfies Dimension[];

function db() {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  return redis;
}

export async function getSearchReport(range: Range, limit = 10): Promise<SearchReport> {
  const today = todayInIndia();
  const span = (end: string) => Array.from({ length: range }, (_, i) => addDays(end, i - range + 1));
  const current = span(today);
  const previous = span(addDays(today, -range));
  const union = (p: ReturnType<ReturnType<typeof db>["pipeline"]>, d: Dimension, days: string[]) => p.zunion(days.length, ...days.map((day) => key("top", d, day)), "WITHSCORES");

  const p = db().pipeline();
  for (const d of [...current, ...previous]) p.hgetall(key("day", d));
  p.pfcount(...current.map((d) => key("searchers", d)));
  union(p, "route", previous);
  for (const d of ROUTE_FIELDS) union(p, d, current);
  for (const d of LISTS) union(p, d, current);
  union(p, "weekday", current);
  const out = await run(p);
  const take = <T>(n: number) => out.splice(0, n) as T[];
  const rows = take<Record<string, string>>(range);
  const old = sum(take<Record<string, string>>(range));
  const [people] = take<number>(1);
  const counts = (flat: string[]) => new Map(rank(flat, Infinity).map((r) => [r.label, r.count]));
  const before = counts(take<string[]>(1)[0]!);
  const [route, persons, empty, seats, pay] = take<string[]>(ROUTE_FIELDS.length).map(counts) as [Map<string, number>, Map<string, number>, Map<string, number>, Map<string, number>, Map<string, number>];
  const lists = take<string[]>(LISTS.length);
  const weekday = counts(take<string[]>(1)[0]!);
  const now = sum(rows);
  return {
    days: current.map((date, i) => ({ date, searches: Number(rows[i]!["event:search"] ?? 0) })),
    searches: now["event:search"] ?? 0, before: old["event:search"] ?? 0, people: people!,
    empty: now["outcome:search:empty"] ?? 0, failed: now["outcome:search:error"] ?? 0,
    routes: [...route].map(([name, searches]) => ({
      route: name, searches, before: before.get(name) ?? 0, people: persons.get(name) ?? 0, empty: empty.get(name) ?? 0, seats: seats.get(name) ?? 0, pay: pay.get(name) ?? 0,
    })),
    hours: Array.from({ length: 24 }, (_, h) => now[`search-hour:${h}`] ?? 0),
    weekdays: WEEKDAYS.map((label) => ({ label, count: weekday.get(label) ?? 0 })),
    top: Object.fromEntries(LISTS.map((d, i) => [d, rank(lists[i]!, limit)])) as SearchReport["top"],
  };
}

/** Every search, newest first, up to the last 10,000. */
export async function getSearchLog(): Promise<Activity[]> {
  return (await db().lrange(key("searches"), 0, -1)).map((l) => JSON.parse(l) as Activity);
}
