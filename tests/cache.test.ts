import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const redis = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));
vi.mock("@/lib/redis", () => ({ getRedis: () => redis.current, warnRedis: vi.fn() }));
import { cached } from "@/lib/cache";

const policy = { freshMs: 1_000, staleMs: 5_000 };

function fakeRedis() {
  const data = new Map<string, string>();
  return {
    data,
    get: async (k: string) => data.get(k) ?? null,
    set: async (k: string, v: string, ...rest: unknown[]) => {
      if (rest.includes("NX") && data.has(k)) return null;
      data.set(k, v);
      return "OK";
    },
  };
}

describe.each([["memory only", false], ["with Redis", true]])("cache, %s", (name, useRedis) => {
  beforeEach(() => { vi.useFakeTimers(); redis.current = useRedis ? fakeRedis() : null; });
  afterEach(() => vi.useRealTimers());

  it("serves fresh, then stale while refreshing, then reloads", async () => {
    let n = 0;
    const get = () => cached(`${name}:swr`, policy, async () => ++n);
    expect(await get()).toBe(1);
    expect(await get()).toBe(1);
    vi.advanceTimersByTime(1_500);
    expect(await get()).toBe(1);
    await vi.waitFor(async () => expect(await get()).toBe(2));
    vi.advanceTimersByTime(20_000);
    expect(await get()).toBe(3);
  });
  it("merges requests made together", async () => {
    const load = vi.fn(async () => "x");
    await Promise.all([1, 2, 3].map(() => cached(`${name}:merge`, policy, load)));
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("does not store failures", async () => {
    await expect(cached(`${name}:fail`, policy, async () => { throw new Error("down"); })).rejects.toThrow("down");
    expect(await cached(`${name}:fail`, policy, async () => "ok")).toBe("ok");
  });
});

describe("cache and Redis", () => {
  afterEach(() => { redis.current = null; });
  it("uses a copy written by another instance", async () => {
    const fake = fakeRedis();
    fake.data.set("hrtc:v1:shared", JSON.stringify({ value: "theirs", freshUntil: Date.now() + 9_000, staleUntil: Date.now() + 9_000 }));
    redis.current = fake;
    expect(await cached("shared", policy, async () => "ours")).toBe("theirs");
  });
  it("keeps working when Redis fails", async () => {
    const down = async () => { throw new Error("ECONNREFUSED"); };
    redis.current = { get: down, set: down };
    expect(await cached("down", policy, async () => "ok")).toBe("ok");
  });
});
