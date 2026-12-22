import "server-only";
import type { Redis } from "ioredis";
import type { AuditEntry } from "../admin/audit";
import { key, run, scan, unlink } from "../admin/keys";
import type { ErrorEntry } from "../admin/metrics";
import { addDays, todayInIndia } from "../dates";
import { getRedis } from "../redis";
import { EVENTS, FUNNEL, type Activity } from "./events";
import { ANALYTICS_KEYS, ANALYTICS_LISTS, DIMENSIONS } from "./record";

export const RANGES = [1, 7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
export const toRange = (value: unknown): Range => RANGES.find((r) => String(r) === value) ?? 7;

function db(): Redis {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  return redis;
}

export type Totals = Record<string, number>;
export interface Ranked { label: string; count: number }
export interface Day { date: string; visitors: number; searches: number; views: number; visits: number; pay: number }

export interface Overview {
  days: Day[];
  now: Totals;
  before: Totals;
  visitors: number;
  visitorsBefore: number;
  online: number;
  funnel: { label: string; count: number }[];
  hours: number[];
  top: Record<(typeof DIMENSIONS)[number], Ranked[]>;
}

export function sum(rows: Record<string, string>[]): Totals {
  const total: Totals = {};
  for (const row of rows) for (const [field, value] of Object.entries(row)) total[field] = (total[field] ?? 0) + Number(value);
  return total;
}

export function rank(flat: string[], limit: number): Ranked[] {
  const list: Ranked[] = [];
  for (let i = 0; i < flat.length; i += 2) list.push({ label: flat[i]!, count: Number(flat[i + 1]) });
  return list.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, limit);
}

export async function getOverview(range: Range, limit = 8): Promise<Overview> {
  const today = todayInIndia();
  const span = (end: string) => Array.from({ length: range }, (_, i) => addDays(end, i - range + 1));
  const current = span(today);
  const previous = span(addDays(today, -range));

  const p = db().pipeline();
  for (const d of [...current, ...previous]) p.hgetall(key("day", d));
  for (const d of current) p.pfcount(key("visitors", d));
  p.pfcount(...current.map((d) => key("visitors", d)));
  p.pfcount(...previous.map((d) => key("visitors", d)));
  p.zcount(key("seen"), Date.now() - 5 * 60_000, "+inf");
  for (const [step] of FUNNEL) p.pfcount(...current.map((d) => key(`step:${step}`, d)));
  for (const dimension of DIMENSIONS) p.zunion(range, ...current.map((d) => key("top", dimension, d)), "WITHSCORES");
  const out = await run(p);
  const take = <T>(n: number) => out.splice(0, n) as T[];

  const rows = take<Record<string, string>>(range);
  const oldRows = take<Record<string, string>>(range);
  const daily = take<number>(range);
  const [visitors, visitorsBefore, online] = take<number>(3);
  const steps = take<number>(FUNNEL.length);
  const tops = take<string[]>(DIMENSIONS.length);
  const now = sum(rows);
  return {
    days: current.map((date, i) => {
      const n = (field: string) => Number(rows[i]![field] ?? 0);
      return { date, visitors: daily[i]!, searches: n("event:search"), views: n("event:view"), visits: n("visits"), pay: n("event:pay") };
    }),
    now, before: sum(oldRows),
    visitors: visitors!, visitorsBefore: visitorsBefore!, online: online!,
    funnel: FUNNEL.map(([, label], i) => ({ label, count: steps[i]! })),
    hours: Array.from({ length: 24 }, (_, h) => now[`hour:${h}`] ?? 0),
    top: Object.fromEntries(DIMENSIONS.map((d, i) => [d, rank(tops[i]!, limit)])) as Overview["top"],
  };
}

const DETAILS = [
  "device", "model", "browser", "browserVersion", "os", "osVersion", "screen", "lang", "tz", "net",
  "ip", "country", "region", "city", "coords", "ref", "utm",
] as const;

/** A detail that was not sent is an empty string. */
export type Visitor = Record<(typeof DETAILS)[number], string> & { id: string; first: number; last: number; visits: number; counts: Totals };

function toVisitor(id: string, h: Record<string, string>): Visitor {
  const details = Object.fromEntries(DETAILS.map((d) => [d, h[d] ?? ""])) as Record<(typeof DETAILS)[number], string>;
  const counts = Object.fromEntries(Object.keys(EVENTS).map((e) => [e, Number(h[e] ?? 0)]).filter(([, n]) => n));
  return { ...details, id, first: Number(h.first), last: Number(h.last), visits: Number(h.visits ?? 0), counts };
}

export async function getVisitors(page: number, size = 50): Promise<{ visitors: Visitor[]; total: number }> {
  const redis = db();
  const start = (page - 1) * size;
  const [ids, total] = (await run(redis.pipeline().zrevrange(key("seen"), start, start + size - 1).zcard(key("seen")))) as [string[], number];
  if (!ids.length) return { visitors: [], total };
  const p = redis.pipeline();
  ids.forEach((id) => p.hgetall(key("visitor", id)));
  const rows = (await run(p)) as Record<string, string>[];
  return { visitors: ids.flatMap((id, i) => (rows[i]!.first ? [toVisitor(id, rows[i]!)] : [])), total };
}

export async function getVisitor(id: string): Promise<{ visitor: Visitor; timeline: Activity[] } | null> {
  const [hash, lines] = (await run(db().pipeline().hgetall(key("visitor", id)).lrange(key("timeline", id), 0, -1))) as [Record<string, string>, string[]];
  return hash.first ? { visitor: toVisitor(id, hash), timeline: lines.map((l) => JSON.parse(l) as Activity) } : null;
}

const list = async <T>(name: string, n: number) => (await db().lrange(key(name), 0, n - 1)).map((l) => JSON.parse(l) as T);
export const getActivity = () => list<Activity>("feed", 1_000);
export const getErrors = (n = 50) => list<ErrorEntry>("errors", n);
export const getAudit = (n = 50) => list<AuditEntry>("audit", n);

export async function resetAnalytics(): Promise<void> {
  const redis = db();
  for (const pattern of ANALYTICS_KEYS) await unlink(redis, await scan(redis, pattern, Infinity));
  await unlink(redis, ANALYTICS_LISTS);
}

export async function getToday(): Promise<Totals> {
  return sum([await db().hgetall(key("day", todayInIndia()))]);
}
