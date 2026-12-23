import "server-only";
import { z } from "zod";
import { getRedis, warnRedis } from "../redis";
import { hashIp } from "../request";
import { audit } from "./audit";
import { key } from "./keys";

/** Mobile networks share one address between many people, so a limit always ends by itself. */
export const GUARD_HOURS = { "1": "1 hour", "24": "1 day", "168": "1 week" } as const;
export type GuardMode = "slow" | "block";
/** A slowed address gets this share of the usual limit. */
export const SLOW_SHARE = 6;

export interface Guard { ip: string; mode: GuardMode; until: number; visitor: string }
const schema = z.object({ ip: z.string(), mode: z.enum(["slow", "block"]), until: z.number(), visitor: z.string() });

const NAME = key("guards");
const RECHECK_MS = 15_000;
let saved: { at: number; rules: Map<string, Guard> } = { at: 0, rules: new Map() };

export function readRules(hash: Record<string, string>, now: number): Map<string, Guard> {
  const rules = new Map<string, Guard>();
  for (const [id, raw] of Object.entries(hash)) {
    try {
      const rule = schema.parse(JSON.parse(raw));
      if (rule.until > now) rules.set(id, rule);
    } catch {
      // An entry that cannot be read limits nobody.
    }
  }
  return rules;
}

async function rules(now = Date.now()): Promise<Map<string, Guard>> {
  if (now - saved.at < RECHECK_MS) return saved.rules;
  const redis = getRedis();
  if (!redis) return new Map();
  // Set first, so a burst of requests asks Redis once.
  saved = { ...saved, at: now };
  try {
    saved = { at: now, rules: readRules(await redis.hgetall(NAME), now) };
  } catch (error) {
    warnRedis(error);
  }
  return saved.rules;
}

export async function guardFor(ip: string, now = Date.now()): Promise<GuardMode | null> {
  const rule = (await rules(now)).get(hashIp(ip));
  return rule && rule.until > now ? rule.mode : null;
}

function db() {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  return redis;
}

export async function listGuards(now = Date.now()): Promise<Guard[]> {
  const hash = await db().hgetall(NAME);
  const live = readRules(hash, now);
  const old = Object.keys(hash).filter((id) => !live.has(id));
  if (old.length) await db().hdel(NAME, ...old);
  return [...live.values()].sort((a, b) => a.until - b.until);
}

export async function setGuard(ip: string, mode: GuardMode, hours: number, visitor: string): Promise<void> {
  const rule: Guard = { ip, mode, visitor, until: Date.now() + hours * 3_600_000 };
  await db().hset(NAME, hashIp(ip), JSON.stringify(rule));
  saved.at = 0;
  await audit(mode === "block" ? "Blocked an address" : "Slowed an address", `Visitor ${visitor.slice(0, 8)}, ${GUARD_HOURS[String(hours) as keyof typeof GUARD_HOURS] ?? `${hours} hours`}`);
}

export async function liftGuard(ip: string): Promise<void> {
  await db().hdel(NAME, hashIp(ip));
  saved.at = 0;
  await audit("Lifted an address limit");
}
