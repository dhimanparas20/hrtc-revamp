import "server-only";
import { after } from "next/server";
import { count } from "./admin/metrics";
import { getRedis, warnRedis } from "./redis";

export interface CachePolicy {
  /** Served as is for this long. */
  freshMs: number;
  /** After that, still served for this long while a new copy is fetched in the background. */
  staleMs: number;
}

export interface Entry {
  value: unknown;
  freshUntil: number;
  staleUntil: number;
}

export const CACHE_PREFIX = "hrtc:v1:";
const MAX_ENTRIES = 500;
/** With Redis, a local copy is checked this often, so a key cleared in the admin panel goes everywhere. */
const RECHECK_MS = 30_000;
const memory = new Map<string, Entry & { checkedAt: number }>();
const inFlight = new Map<string, Promise<unknown>>();

/** Memory first, then Redis if configured, then HRTC. Failed loads are never stored. */
export async function cached<T>(key: string, policy: CachePolicy, load: () => Promise<T>): Promise<T> {
  const local = memory.get(key);
  let entry: Entry | undefined = local;
  if (!local || local.freshUntil <= Date.now() || local.checkedAt + RECHECK_MS <= Date.now()) {
    const shared = await readRedis(key);
    if (shared === null) {
      memory.delete(key);
      entry = undefined;
    } else if (shared && shared.freshUntil >= (local?.freshUntil ?? 0)) {
      entry = shared;
      remember(key, shared);
    }
  }
  const now = Date.now();
  if (entry && entry.freshUntil > now) {
    count("cache:hit");
    return entry.value as T;
  }
  if (entry && entry.staleUntil > now) {
    count("cache:stale");
    inBackground(async () => {
      if (await claimRefresh(key)) await refresh(key, policy, load);
    });
    return entry.value as T;
  }
  count("cache:miss");
  return refresh(key, policy, load);
}

/** Drops matching copies from this instance. */
export function forget(matches: (key: string) => boolean): void {
  for (const key of memory.keys()) if (matches(key)) memory.delete(key);
}

function refresh<T>(key: string, policy: CachePolicy, load: () => Promise<T>): Promise<T> {
  const running = inFlight.get(key);
  if (running) return running as Promise<T>;
  const work = (async () => {
    const value = await load();
    const now = Date.now();
    const entry = { value, freshUntil: now + policy.freshMs, staleUntil: now + policy.freshMs + policy.staleMs };
    remember(key, entry);
    await writeRedis(key, entry);
    return value;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, work);
  return work;
}

function remember(key: string, entry: Entry) {
  memory.delete(key);
  memory.set(key, { ...entry, checkedAt: Date.now() });
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value!);
}

function inBackground(work: () => Promise<unknown>) {
  const safe = () => work().catch((error) => console.warn("[cache] background refresh failed:", error instanceof Error ? error.message : error));
  try {
    after(safe); // Keeps a serverless function alive until the refresh ends.
  } catch {
    void safe(); // Outside a request.
  }
}

/** null means Redis has no such key. undefined means Redis could not be asked. */
async function readRedis(key: string): Promise<Entry | null | undefined> {
  const redis = getRedis();
  if (!redis) return undefined;
  try {
    const raw = await redis.get(CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as Entry) : null;
  } catch (error) {
    warnRedis(error);
    return undefined;
  }
}

async function writeRedis(key: string, entry: Entry): Promise<void> {
  try {
    await getRedis()?.set(CACHE_PREFIX + key, JSON.stringify(entry), "PX", Math.max(1, entry.staleUntil - Date.now()));
  } catch (error) {
    warnRedis(error);
  }
}

/** Lets only one instance refresh a stale entry at a time. */
async function claimRefresh(key: string): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return true;
  try {
    return (await redis.set(`${CACHE_PREFIX}lock:${key}`, "1", "PX", 15_000, "NX")) === "OK";
  } catch (error) {
    warnRedis(error);
    return true;
  }
}
