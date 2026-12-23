import "server-only";
import { checkHrtc } from "../admin/health";
import { key, run, TOTALS_TTL_S } from "../admin/keys";
import { addDays, todayInIndia } from "../dates";
import { getSeats, HrtcError, loadServices } from "../hrtc/client";
import { getRedis, warnRedis } from "../redis";
import { ROUTES } from "../routes";
import { PARTS, type Change, type Check, type DayTotals, type Part, type State, type UptimeReport } from "./types";

/** A little under ten minutes, so a page that asks every ten is never just too early. */
const EVERY_S = 9 * 60;
const MAX_CHECKS = 200;
const MAX_CHANGES = 100;
const DAYS = 30;
const ALERT_EVERY_S = 6 * 3_600;
/** Leaves time to save the result before the host stops the function. */
const SEATS_LIMIT_MS = 14_000;

const stateOf = (error: unknown): State =>
  error instanceof HrtcError ? (error.code === "changed" ? "changed" : error.code === "unsupported" ? "skipped" : "down") : "down";

/** Asks HRTC for a busy route tomorrow, then one seat map. It never sends a booking, so no seat is held. */
async function probe(): Promise<Pick<Check, "search" | "seats">> {
  const { from, to } = ROUTES[0]!;
  const date = addDays(todayInIndia(), 1);
  let bus;
  try {
    bus = (await loadServices(from.id, to.id, date)).services.find((s) => s.booking && s.seats > 0);
  } catch (error) {
    return { search: stateOf(error), seats: "skipped" };
  }
  if (!bus?.booking) return { search: "up", seats: "skipped" };
  const { routeId, categoryId, arrivalDay } = bus.booking;
  const query = { from: from.id, to: to.id, date, serviceId: bus.serviceId, routeId, categoryId, departure: bus.departure, arrival: bus.arrival, arrivalDay };
  const slow = new Promise<State>((done) => setTimeout(() => done("down"), SEATS_LIMIT_MS));
  return { search: "up", seats: await Promise.race([getSeats(query).then((): State => "up", stateOf), slow]) };
}

export function changesBetween(before: Check | null, now: Check): Change[] {
  return PARTS.flatMap((part) => {
    const from = before?.[part] ?? null;
    const to = now[part];
    // A skipped check says nothing about the part.
    return to === "skipped" || from === "skipped" || from === to || (from === null && to === "up") ? [] : [{ t: now.t, part, from, to }];
  });
}

/** Runs at most once every few minutes, however many people ask. Returns null when it is not due. */
export async function checkIfDue(): Promise<Check | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    if ((await redis.set(key("uptime-lock"), 1, "EX", EVERY_S, "NX")) !== "OK") return null;
    const [home, found] = await Promise.all([checkHrtc(), probe()]);
    const check: Check = { t: Date.now(), hrtc: home.ok ? "up" : "down", ...found, ms: home.ms };
    const last = await redis.lindex(key("uptime"), 0);
    const changes = changesBetween(last ? (JSON.parse(last) as Check) : null, check);
    const day = key("uptime-day", todayInIndia());
    const p = redis.pipeline().lpush(key("uptime"), JSON.stringify(check)).ltrim(key("uptime"), 0, MAX_CHECKS - 1).expire(key("uptime"), TOTALS_TTL_S);
    for (const part of PARTS) p.hincrby(day, `${part}:${check[part]}`, 1);
    p.expire(day, TOTALS_TTL_S);
    for (const change of changes) p.lpush(key("uptime-log"), JSON.stringify(change));
    p.ltrim(key("uptime-log"), 0, MAX_CHANGES - 1).expire(key("uptime-log"), TOTALS_TTL_S);
    await run(p);
    return check;
  } catch (error) {
    warnRedis(error);
    return null;
  }
}

/** True at most once in six hours while HRTC's pages cannot be read, so the monitor sends one email. */
export async function alertDue(): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return false;
  try {
    const last = await redis.lindex(key("uptime"), 0);
    const check = last ? (JSON.parse(last) as Check) : null;
    if (!check || !PARTS.some((part) => check[part] === "changed")) return false;
    return (await redis.set(key("uptime-alert"), 1, "EX", ALERT_EVERY_S, "NX")) === "OK";
  } catch (error) {
    warnRedis(error);
    return false;
  }
}

export async function getUptime(): Promise<UptimeReport | null> {
  const redis = getRedis();
  if (!redis) return null;
  const today = todayInIndia();
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1));
  try {
    const p = redis.pipeline().lrange(key("uptime"), 0, 19).lrange(key("uptime-log"), 0, 29);
    dates.forEach((d) => p.hgetall(key("uptime-day", d)));
    const [checks, log, ...rows] = (await run(p)) as [string[], string[], ...Record<string, string>[]];
    const days = dates.map((date, i): DayTotals => {
      const h = rows[i]!;
      const parts = Object.fromEntries(PARTS.map((part) => {
        const n = (state: State) => Number(h[`${part}:${state}`] ?? 0);
        return [part, { up: n("up"), bad: n("down") + n("changed") }];
      })) as Record<Part, { up: number; bad: number }>;
      return { date, parts };
    });
    return { checks: checks.map((c) => JSON.parse(c) as Check), changes: log.map((c) => JSON.parse(c) as Change), days };
  } catch (error) {
    warnRedis(error);
    return null;
  }
}
