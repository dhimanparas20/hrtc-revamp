import "server-only";
import { after } from "next/server";
import { getRedis, warnRedis } from "./redis";

export interface CachePolicy {
  /** Served as is for this long. */
  freshMs: number;
  /** After that, still served for this long while a new copy is fetched in the background. */
  staleMs: number;
}

interface Entry {
  value: unknown;
  freshUntil: number;
  staleUntil: number;
}

const PREFIX = "hrtc:v1:";
const MAX_ENTRIES = 500;
const memory = new Map<string, Entry>();
const inFlight = new Map<string, Promise<unknown>>();

/** Memory first, then Redis if configured, then HRTC. Failed loads are never stored. */
export async function cached<T>(key: string, policy: CachePolicy, load: () => Promise<T>): Promise<T> {
  let entry = memory.get(key);
  if (!entry || entry.freshUntil <= Date.now()) {
    // Another instance may already have a newer copy.
    const shared = await readRedis(key);
    if (shared && shared.freshUntil > (entry?.freshUntil ?? 0)) {
      entry = shared;
      remember(key, shared);
    }
  }
  const now = Date.now();
  if (entry && entry.freshUntil > now) return entry.value as T;
  if (entry && entry.staleUntil > now) {
    inBackground(async () => {
      if (await claimRefresh(key)) await refresh(key, policy, load);
    });
    return entry.value as T;
  }
  return refresh(key, policy, load);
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
  memory.set(key, entry);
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

async function readRedis(key: string): Promise<Entry | null> {
  try {
    const raw = await getRedis()?.get(PREFIX + key);
    return raw ? (JSON.parse(raw) as Entry) : null;
  } catch (error) {
    warnRedis(error);
    return null;
  }
}

async function writeRedis(key: string, entry: Entry): Promise<void> {
  try {
    await getRedis()?.set(PREFIX + key, JSON.stringify(entry), "PX", Math.max(1, entry.staleUntil - Date.now()));
  } catch (error) {
    warnRedis(error);
  }
}

/** Lets only one instance refresh a stale entry at a time. */
async function claimRefresh(key: string): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return true;
  try {
    return (await redis.set(`${PREFIX}lock:${key}`, "1", "PX", 15_000, "NX")) === "OK";
  } catch (error) {
    warnRedis(error);
    return true;
  }
}
