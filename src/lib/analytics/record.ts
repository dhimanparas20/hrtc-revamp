import "server-only";
import { ADMIN_PREFIX, key, run, TOTALS_TTL_S, unlink, VISITOR_TTL_S } from "../admin/keys";
import { todayInIndia } from "../dates";
import { getDestinations, getOrigins } from "../hrtc/client";
import { getRedis, warnRedis } from "../redis";
import { FLOWS, flowKey, isStep } from "./funnels";
import { isIgnored } from "./ignored";
import type { ClientContext } from "../request";
import { FUNNEL, PATHS, type Activity, type TrackedEvent } from "./events";

const MAX_FEED = 1_000;
const MAX_TIMELINE = 100;
const MAX_VISITORS = 20_000;
const MAX_TOP = 1_000;
const MAX_SEARCHES = 10_000;

export const DIMENSIONS = ["route", "empty", "path", "bus", "lead", "device", "browser", "os", "country", "city", "ref", "utm"] as const;
/** Shown on the Searches page. "pair" holds stop IDs and feeds the popular routes on the home page. */
type SearchDimension = "pair" | "people" | "from" | "to" | "travel" | "weekday" | "route-seats" | "route-pay";
export type Dimension = (typeof DIMENSIONS)[number] | SearchDimension;

export function leadLabel(travel: string, today: string): string | null {
  const days = Math.round((Date.parse(travel) - Date.parse(today)) / 86_400_000);
  if (!(days >= 0)) return null;
  return days === 0 ? "Same day" : days === 1 ? "Next day" : days <= 7 ? "2 to 7 days" : days <= 30 ? "8 to 30 days" : "Over 30 days";
}

const hourInIndia = (now: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(now));

/** Names come from HRTC's own list, never from the browser. */
async function routeName(from?: string, to?: string): Promise<string | undefined> {
  if (!from || !to) return undefined;
  // Some stops are only destinations, so they are missing from the starting list.
  const [origins, destinations] = await Promise.all([getOrigins().catch(() => []), getDestinations(from).catch(() => [])]);
  const name = (id: string) => [...origins, ...destinations].find((p) => p.id === id)?.name ?? `Stop ${id}`;
  return `${name(from)} → ${name(to)}`;
}

export async function record(event: TrackedEvent, from: ClientContext, now = new Date()): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  const today = todayInIndia(now);
  const { v, s, e, outcome } = event;
  try {
    if (await isIgnored(v)) return;
  } catch (error) {
    return warnRedis(error);
  }
  const t = now.getTime();
  const path = event.path === undefined ? undefined : PATHS.includes(event.path) ? event.path : "Other";
  const route = await routeName(event.from, event.to);
  const activity: Activity = { t, v, e, path, route, date: event.date, n: event.n, bus: event.bus, dep: event.dep, outcome };
  const line = JSON.stringify(activity);
  const own = JSON.stringify({ ...activity, ip: from.ip || undefined });
  const visitor = key("visitor", v);
  const timeline = key("timeline", v);
  const day = key("day", today);

  try {
    const [isNew, newVisit] = await run(redis.pipeline().hsetnx(visitor, "first", t).set(key("visit", s), 1, "EX", 86_400, "NX"));
    // One person searching the same route again and again must not push it up the list.
    const pair = e === "search" && route ? `${event.from}:${event.to}` : null;
    const firstToday = pair !== null && (await run(redis.multi().sadd(key("once", today, v), pair).expire(key("once", today, v), 2 * 86_400)))[0] === 1;

    // Each visit counts once for each step, whatever it repeats.
    const flows = isStep(e) ? FLOWS.flatMap((flow) => {
      const label = { device: from.device, browser: from.browser, route }[flow];
      return label ? [{ flow, label }] : [];
    }) : [];
    const seen = key("flow-seen", s);
    const firsts = flows.length
      ? await run(flows.reduce((q, { flow, label }) => q.sadd(seen, `${flow}|${e}|${label}`), redis.pipeline()).expire(seen, 86_400))
      : [];

    const p = redis.pipeline();
    flows.forEach(({ flow, label }, i) => {
      if (firsts[i] !== 1) return;
      const k = flowKey(flow, e, today);
      p.zincrby(k, 1, label).zremrangebyrank(k, 0, -MAX_TOP - 1).expire(k, TOTALS_TTL_S);
    });
    const total = (field: string) => p.hincrby(day, field, 1);
    const unique = (name: string, member: string) => p.pfadd(key(name, today), member).expire(key(name, today), TOTALS_TTL_S);
    const top = (dimension: Dimension, label: string | null | undefined) => {
      if (!label) return;
      const k = key("top", dimension, today);
      p.zincrby(k, 1, label).zremrangebyrank(k, 0, -MAX_TOP - 1).expire(k, TOTALS_TTL_S);
    };

    total(`event:${e}`);
    if (outcome) total(`outcome:${e}:${outcome}`);
    if (e === "view") total(`hour:${hourInIndia(now)}`);
    unique("visitors", v);
    if (FUNNEL.some(([step]) => step === e)) unique(`step:${e}`, s);
    if (e === "view") top("path", path);
    if (e === "search") {
      top("route", route);
      if (outcome === "empty") top("empty", route);
      if (event.date) {
        top("lead", leadLabel(event.date, today));
        top("travel", event.date);
        top("weekday", new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(Date.parse(event.date)));
      }
      const [start, end] = route?.split(" → ") ?? [];
      top("from", start);
      top("to", end);
      if (firstToday) {
        top("people", route);
        if (outcome === "ok") top("pair", pair);
      }
      total(`search-hour:${hourInIndia(now)}`);
      unique("searchers", v);
      p.lpush(key("searches"), line).ltrim(key("searches"), 0, MAX_SEARCHES - 1).expire(key("searches"), VISITOR_TTL_S);
    }
    if (e === "seats") {
      top("bus", event.bus);
      top("route-seats", route);
    }
    if (e === "pay") top("route-pay", route);
    if (isNew) total("new");
    if (newVisit) {
      total("visits");
      p.hincrby(visitor, "visits", 1);
      top("device", from.device);
      top("browser", from.browser);
      top("os", from.os);
      top("country", from.country);
      top("city", from.city && [from.city, from.country].filter(Boolean).join(", "));
      top("ref", event.ref ?? "Direct");
      top("utm", event.utm);
    }
    const { screen, lang, tz, net } = event;
    const sent = Object.fromEntries(Object.entries({ screen, lang, tz, net }).filter(([, value]) => value));
    p.hset(visitor, { last: t, ...from, ...sent, ...(isNew ? { ref: event.ref ?? "Direct", utm: event.utm ?? "" } : {}) })
      .hincrby(visitor, e, 1).expire(visitor, VISITOR_TTL_S)
      .lpush(timeline, own).ltrim(timeline, 0, MAX_TIMELINE - 1).expire(timeline, VISITOR_TTL_S)
      .lpush(key("feed"), line).ltrim(key("feed"), 0, MAX_FEED - 1).expire(key("feed"), VISITOR_TTL_S)
      .zremrangebyscore(key("seen"), 0, t - VISITOR_TTL_S * 1000)
      .zadd(key("seen"), t, v)
      .expire(day, TOTALS_TTL_S)
      .zcard(key("seen"));
    const extra = Number((await run(p)).at(-1)) - MAX_VISITORS;
    if (extra > 0) {
      const dropped = (await redis.zpopmin(key("seen"), extra)).filter((_, i) => i % 2 === 0);
      await unlink(redis, dropped.flatMap((old) => [key("visitor", old), key("timeline", old)]));
    }
  } catch (error) {
    warnRedis(error);
  }
}

/** Removes one visitor's profile and activity. Daily totals cannot be traced to them. */
export async function deleteVisitor(v: string): Promise<void> {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  const p = redis.pipeline().unlink(key("visitor", v), key("timeline", v), key("once", todayInIndia(), v)).zrem(key("seen"), v);
  for (const name of [key("feed"), key("searches")]) {
    const theirs = new Set((await redis.lrange(name, 0, -1)).filter((line) => (JSON.parse(line) as Activity).v === v));
    for (const line of theirs) p.lrem(name, 0, line);
  }
  await run(p);
}

/** Everything analytics wrote. Admin sessions, login limits and the audit log stay. */
export const ANALYTICS_KEYS = ["day", "visitors", "step", "top", "visitor", "timeline", "visit", "once", "searchers", "flow", "flow-seen"].map((k) => `${ADMIN_PREFIX}${k}:*`);
export const ANALYTICS_LISTS = ["feed", "searches", "seen", "errors"].map((k) => key(k));
