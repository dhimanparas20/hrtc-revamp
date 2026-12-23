import { describe, expect, it } from "vitest";
import { readRules } from "@/lib/admin/guard";
import { summarise } from "@/lib/admin/hrtc-report";
import { worstStep } from "@/lib/analytics/funnels";
import { changesBetween } from "@/lib/uptime/checks";
import { outcomeOf, toDelivery } from "@/lib/uptime/github";
import type { Check } from "@/lib/uptime/types";

it("drops limits that ended or cannot be read", () => {
  const rule = (until: number) => JSON.stringify({ ip: "1.1.1.1", mode: "block", visitor: "v", until });
  expect([...readRules({ a: rule(200), b: rule(50), c: "{", d: '{"mode":"all"}' }, 100).keys()]).toEqual(["a"]);
});

it("counts an unreadable page as a failure", () => {
  expect(summarise("2026-12-23", { "ok:services": "8", "ok:layout": "2", "timeout:services": "1", "changed:layout": "1", ms: "1100", timed: "11" }))
    .toEqual({ date: "2026-12-23", requests: 11, ok: 9, changed: 1, averageMs: 100 });
  expect(summarise("2026-12-23", {})).toMatchObject({ requests: 0, averageMs: null });
});

it("marks the step that loses the largest share, ignoring tiny numbers", () => {
  expect(worstStep([100, 80, 20, 15])).toBe(2);
  expect(worstStep([4, 0, 0])).toBeNull();
  expect(worstStep([10, 10, 10])).toBeNull();
});

describe("uptime", () => {
  const check = (c: Partial<Check> = {}): Check => ({ t: 1, ms: 1, hrtc: "up", search: "up", seats: "up", ...c });
  it("logs only real changes", () => {
    expect(changesBetween(null, check())).toEqual([]);
    expect(changesBetween(check(), check({ seats: "skipped" }))).toEqual([]);
    expect(changesBetween(check(), check({ search: "changed" }))).toEqual([{ t: 1, part: "search", from: "up", to: "changed" }]);
    expect(changesBetween(null, check({ hrtc: "down" }))).toHaveLength(1);
  });
  it("keeps only results and times from GitHub, because the repository is private", () => {
    const run = (conclusion: string) => ({ status: "completed", conclusion, created_at: "2026-12-23T06:00:00Z", display_title: "secret title" });
    const t = Date.parse("2026-12-23T06:00:00Z");
    const out = toDelivery({ workflow_runs: [run("success")] }, { workflow_runs: [run("success"), run("failure")] }, { statuses: [{ context: "Vercel", state: "success", updated_at: "2026-12-23T06:00:00Z" }] });
    expect(out).toEqual({ deploy: { t, outcome: "ok" }, tests: [{ t, outcome: "ok" }], outside: { ok: 1, failed: 1 } });
  });
  it("reads GitHub results", () => {
    expect([outcomeOf("in_progress", null), outcomeOf("completed", "success"), outcomeOf("completed", "failure"), outcomeOf("completed", "cancelled")]).toEqual(["running", "ok", "failed", "other"]);
  });
});
