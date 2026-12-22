import "server-only";
import { CACHE_PREFIX, forget, type Entry } from "../cache";
import { getOrigins } from "../hrtc/client";
import { getRedis } from "../redis";
import { run, scan, unlink } from "./keys";

/** Every kind of cached data. Rate limits and refresh locks share the prefix but are not shown. */
export const GROUPS = {
  origins: "Starting stops",
  destinations: "Destinations",
  services: "Bus lists",
  timetable: "Route page timetables",
  "bus-status": "Bus status",
  weather: "Weather",
  road: "Route map lines",
  popular: "Popular routes",
} as const;
export type Group = keyof typeof GROUPS;
export const isGroup = (value: unknown): value is Group => typeof value === "string" && Object.hasOwn(GROUPS, value);
const groupOf = (key: string) => key.split(":", 1)[0];

export interface CacheItem { key: string; group: Group; label: string; bytes: number; ttlMs: number }

function db() {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  return redis;
}

async function cacheKeys(group?: Group): Promise<string[]> {
  const keys = (await scan(db(), `${CACHE_PREFIX}*`, Infinity)).map((k) => k.slice(CACHE_PREFIX.length));
  return keys.filter((k) => isGroup(groupOf(k)) && (!group || groupOf(k) === group));
}

export async function listCache(): Promise<CacheItem[]> {
  const keys = await cacheKeys();
  if (!keys.length) return [];
  const p = db().pipeline();
  for (const k of keys) p.strlen(CACHE_PREFIX + k).pttl(CACHE_PREFIX + k);
  const sizes = (await run(p)) as number[];
  const names = new Map((await getOrigins().catch(() => [])).map((s) => [s.id, s.name]));
  return keys.map((key, i): CacheItem => {
    const [group, ...rest] = key.split(":") as [Group, ...string[]];
    const label = group === "origins" ? "All stops" : rest.map((part) => names.get(part) ?? part).join(", ");
    return { key, group, label, bytes: sizes[i * 2]!, ttlMs: sizes[i * 2 + 1]! };
  }).filter((item) => item.ttlMs > 0).sort((a, b) => a.key.localeCompare(b.key));
}

export async function readCache(key: string): Promise<Entry | null> {
  if (!isGroup(groupOf(key))) return null;
  const raw = await db().get(CACHE_PREFIX + key);
  return raw ? (JSON.parse(raw) as Entry) : null;
}

export async function clearKey(key: string): Promise<number> {
  if (!isGroup(groupOf(key))) return 0;
  forget((k) => k === key);
  return unlink(db(), [CACHE_PREFIX + key]);
}

export async function clearCache(group?: Group): Promise<number> {
  const keys = await cacheKeys(group);
  forget((k) => !group || groupOf(k) === group);
  return unlink(db(), keys.map((k) => CACHE_PREFIX + k));
}
