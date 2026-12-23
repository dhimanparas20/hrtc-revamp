import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { audit } from "../admin/audit";
import { key, run, unlink, VISITOR_TTL_S } from "../admin/keys";
import { parseIndiaLocal } from "../dates";
import { getOrigins } from "../hrtc/client";
import type { Place } from "../hrtc/types";
import { notifyReport, notifyUpdate } from "../push/store";
import { getRedis } from "../redis";
import { RequestError } from "../request-error";
import { CATEGORIES, checkReport, type Feed, type Level, type Report, type ReportInput, type Update } from "./types";

export type ReportMode = "open" | "review" | "off";
export type ReportStatus = "live" | "pending" | "ended";

export interface Reply { t: number; contact: string; message: string }
export interface AdminReport extends Report { status: ReportStatus; flags: number; contact: string; replies: Reply[] }

const MAX_REPORTS = 5_000;
const MAX_PUBLIC = 200;
const MAX_REPLIES = 50;
/** This many people marking a report as wrong sends it back for review. */
const FLAGS_TO_HIDE = 3;
const VOTES_TTL_S = 7 * 86_400;

function db() {
  const redis = getRedis();
  if (!redis) throw new RequestError(503, "Alerts are not available right now. Try again later.");
  return redis;
}

const parts = (id: string) => ({ main: key("report", id), confirms: key("confirms", id), flags: key("flags", id), replies: key("replies", id) });
const allKeys = (id: string) => Object.values(parts(id));

export async function getReportMode(): Promise<ReportMode> {
  const mode = await db().hget(key("settings"), "reports");
  return mode === "review" || mode === "off" ? mode : "open";
}

export async function setReportMode(mode: ReportMode): Promise<void> {
  await db().hset(key("settings"), "reports", mode);
  await audit("Changed who can report", { open: "Reports go live", review: "Every report is reviewed", off: "Reporting is off" }[mode]);
}

/** While booking is paused, every page shows a banner and seats cannot be chosen. */
export async function getPause(): Promise<{ since: number } | null> {
  const since = Number(await db().hget(key("settings"), "paused"));
  return since > 0 ? { since } : null;
}

export async function setPause(on: boolean): Promise<void> {
  await (on ? db().hset(key("settings"), "paused", Date.now()) : db().hdel(key("settings"), "paused"));
  await audit(on ? "Paused booking" : "Resumed booking");
}

/** Names come from HRTC's list. An ID that is not on it is refused. */
export async function findPlace(id: string): Promise<Place | undefined> {
  if (!id) return undefined;
  const place = (await getOrigins()).find((p) => p.id === id);
  if (!place) throw new RequestError(400, "Choose a stop from the list.");
  return place;
}

type Hash = Record<string, string>;
type Saved = Omit<Report, "verified" | "confirms"> & { contact: string };

function toReport(h: Hash, confirms: number): AdminReport | null {
  if (!h.data) return null;
  return { ...(JSON.parse(h.data) as Saved), expires: Number(h.expires), status: h.status as ReportStatus, verified: h.verified === "1", confirms, flags: 0, replies: [] };
}

export async function createReport(input: ReportInput, ip: string): Promise<{ report: Report; live: boolean }> {
  const redis = db();
  const mode = await getReportMode();
  if (mode === "off") throw new RequestError(403, "Reporting is turned off right now.");
  const problem = Object.values(checkReport(input))[0];
  if (problem || !input.category) throw new RequestError(400, problem ?? "Choose what happened");
  const [from, to] = await Promise.all([findPlace(input.from), findPlace(input.to)]);

  const now = Date.now();
  const text = input.text.trim();
  const same = createHash("sha256").update(`${ip}\n${input.category}\n${text.toLowerCase()}`).digest("hex").slice(0, 32);
  if ((await redis.set(key("repeat", same), 1, "EX", 3600, "NX")) !== "OK") throw new RequestError(409, "You have already sent this report.");

  const id = randomUUID();
  const { hours, review } = CATEGORIES[input.category];
  const live = mode === "open" && !review;
  const lostFound = input.category === "lost_found";
  const expires = now + hours * 3_600_000;
  const saved: Saved = {
    id, t: now, category: input.category, kind: lostFound && input.kind ? input.kind : undefined,
    bus: input.bus.trim().toUpperCase() || undefined, from, to, place: input.place.trim() || undefined,
    when: parseIndiaLocal(input.when)!, text, expires, contact: lostFound ? input.contact.trim() : "",
  };
  const { main } = parts(id);
  const out = await run(redis.multi()
    .hset(main, { data: JSON.stringify(saved), status: live ? "live" : "pending", expires, verified: 0, reviewed: 0 })
    .expire(main, VISITOR_TTL_S)
    .zadd(key("reports"), now, id)
    .zadd(key(live ? "live" : "pending"), live ? expires : now, id)
    .zremrangebyscore(key("live"), 0, now)
    .zremrangebyscore(key("reports"), 0, now - VISITOR_TTL_S * 1000)
    .zremrangebyscore(key("pending"), 0, now - VISITOR_TTL_S * 1000)
    .zcard(key("reports")));
  const extra = Number(out.at(-1)) - MAX_REPORTS;
  if (extra > 0) {
    const old = (await redis.zpopmin(key("reports"), extra)).filter((_, i) => i % 2 === 0);
    await run(redis.pipeline().zrem(key("live"), ...old).zrem(key("pending"), ...old));
    await unlink(redis, old.flatMap(allKeys));
  }
  const report = publicReport({ ...saved, verified: false, confirms: 0 });
  if (live) notifyReport(report);
  return { report, live };
}

/** Picks public fields one by one, so contact details can never slip through. */
function publicReport(r: Report): Report {
  const { id, t, category, kind, bus, from, to, place, when, text, expires, verified, confirms } = r;
  return { id, t, category, kind, bus, from, to, place, when, text, expires, verified, confirms };
}

async function load(ids: string[]): Promise<AdminReport[]> {
  if (!ids.length) return [];
  const p = db().pipeline();
  for (const id of ids) p.hgetall(parts(id).main).scard(parts(id).confirms);
  const out = await run(p);
  return ids.flatMap((_, i) => toReport(out[i * 2] as Hash, Number(out[i * 2 + 1])) ?? []);
}

export async function getFeed(): Promise<Feed> {
  if (!getRedis()) return { updates: [], reports: [], reporting: false };
  const now = Date.now();
  const [updates, ids, mode, paused] = await Promise.all([listUpdates(), db().zrangebyscore(key("live"), now, "+inf"), getReportMode(), getPause()]);
  const reports = (await load(ids)).filter((r) => r.status === "live" && r.expires > now);
  return {
    updates: updates.filter((u) => u.expires === null || u.expires > now),
    reports: reports.sort((a, b) => b.t - a.t).slice(0, MAX_PUBLIC).map(publicReport),
    reporting: mode !== "off",
    paused,
  };
}

async function mustBeLive(id: string): Promise<Hash> {
  const h = await db().hgetall(parts(id).main);
  if (h.status !== "live" || Number(h.expires) <= Date.now()) throw new RequestError(404, "This report is no longer listed.");
  return h;
}

/** One vote per connection. `voter` is a shortened hash, kept for a week. */
export async function vote(id: string, kind: "confirm" | "flag", voter: string): Promise<void> {
  const h = await mustBeLive(id);
  const redis = db();
  const set = kind === "confirm" ? parts(id).confirms : parts(id).flags;
  const [added, , total] = (await run(redis.multi().sadd(set, voter).expire(set, VOTES_TTL_S).scard(set))) as number[];
  // Once an admin has reviewed a report, visitors can no longer hide it.
  if (kind === "flag" && added && total! >= FLAGS_TO_HIDE && h.reviewed !== "1") {
    await run(redis.multi().hset(parts(id).main, "status", "pending").zrem(key("live"), id).zadd(key("pending"), Date.now(), id));
  }
}

export async function replyTo(id: string, contact: string, message: string): Promise<void> {
  const h = await mustBeLive(id);
  if ((JSON.parse(h.data!) as Saved).category !== "lost_found") throw new RequestError(400, "Replies are only for lost and found.");
  const { replies } = parts(id);
  const reply: Reply = { t: Date.now(), contact, message };
  await run(db().multi().lpush(replies, JSON.stringify(reply)).ltrim(replies, 0, MAX_REPLIES - 1).expire(replies, VISITOR_TTL_S));
}

// Admin

export async function countPending(): Promise<number> {
  return db().zcard(key("pending"));
}

export async function listReports(show: "pending" | "live" | "ended", page: number, size = 20): Promise<{ reports: AdminReport[]; total: number }> {
  const redis = db();
  const now = Date.now();
  let ids: string[];
  if (show === "pending") ids = await redis.zrevrange(key("pending"), 0, -1);
  else {
    const live = new Set(await redis.zrangebyscore(key("live"), now, "+inf"));
    const all = await redis.zrevrange(key("reports"), 0, -1);
    const pending = new Set(await redis.zrange(key("pending"), 0, -1));
    ids = all.filter((id) => (show === "live" ? live.has(id) : !live.has(id) && !pending.has(id)));
  }
  const reports = await load(ids.slice((page - 1) * size, page * size));
  if (reports.length) {
    const p = redis.pipeline();
    for (const r of reports) p.scard(parts(r.id).flags).lrange(parts(r.id).replies, 0, -1);
    const out = await run(p);
    reports.forEach((r, i) => {
      r.flags = Number(out[i * 2]);
      r.replies = (out[i * 2 + 1] as string[]).map((l) => JSON.parse(l) as Reply);
    });
  }
  return { reports, total: ids.length };
}

export type ReportAction = "publish" | "verify" | "end" | "delete";

export async function moderate(id: string, action: ReportAction): Promise<void> {
  const redis = db();
  const [report] = await load([id]);
  if (!report) return;
  const { main, flags } = parts(id);
  const about = `${CATEGORIES[report.category].label}, reported ${new Date(report.t).toISOString().slice(0, 16).replace("T", " ")} UTC`;
  if (action === "delete") {
    await run(redis.multi().unlink(...allKeys(id)).zrem(key("reports"), id).zrem(key("live"), id).zrem(key("pending"), id));
    return audit("Deleted a report", about);
  }
  if (action === "end") {
    await run(redis.multi().hset(main, { status: "ended", reviewed: 1 }).zrem(key("live"), id).zrem(key("pending"), id));
    return audit("Took down a report", about);
  }
  // A late approval still gets its full time on the site.
  const expires = report.status === "live" ? report.expires : Date.now() + CATEGORIES[report.category].hours * 3_600_000;
  await run(redis.multi()
    .hset(main, { status: "live", reviewed: 1, expires, ...(action === "verify" ? { verified: 1 } : {}) })
    .del(flags).zadd(key("live"), expires, id).zrem(key("pending"), id));
  if (report.status === "pending") notifyReport(publicReport({ ...report, verified: action === "verify" || report.verified }));
  await audit(action === "verify" ? "Marked a report as checked" : "Published a report", about);
}

export async function listUpdates(): Promise<Update[]> {
  const all = await db().hvals(key("updates"));
  return all.map((u) => JSON.parse(u) as Update).sort((a, b) => b.t - a.t);
}

export async function createUpdate(input: { level: Level; title: string; text: string; titleHi: string; textHi: string; from: string; to: string; hours: number; notify: boolean }): Promise<void> {
  const [from, to] = await Promise.all([findPlace(input.from), findPlace(input.to)]);
  const now = Date.now();
  const update: Update = { id: randomUUID(), t: now, level: input.level, title: input.title, text: input.text, titleHi: input.titleHi || undefined, textHi: input.textHi || undefined, from, to, expires: input.hours ? now + input.hours * 3_600_000 : null };
  await db().hset(key("updates"), update.id, JSON.stringify(update));
  if (input.notify) notifyUpdate(update);
  await audit("Posted an alert", update.title);
}

export async function endUpdate(id: string): Promise<void> {
  const raw = await db().hget(key("updates"), id);
  if (!raw) return;
  const update = JSON.parse(raw) as Update;
  await db().hset(key("updates"), id, JSON.stringify({ ...update, expires: Date.now() }));
  await audit("Ended an alert", update.title);
}

export async function deleteUpdate(id: string): Promise<void> {
  const raw = await db().hget(key("updates"), id);
  if (!raw) return;
  await db().hdel(key("updates"), id);
  await audit("Deleted an alert", (JSON.parse(raw) as Update).title);
}
