import "server-only";
import { key, run } from "../admin/keys";
import { addDays, todayInIndia } from "../dates";
import { getRedis } from "../redis";
import { FUNNEL, type EventName } from "./events";
import type { Range } from "./read";

export const FLOWS = ["device", "browser", "route"] as const;
export type Flow = (typeof FLOWS)[number];
export interface FlowRow { label: string; steps: number[]; /** Index of the step that lost the largest share. */ worst: number | null }

const STEPS = FUNNEL.map(([step]) => step);
export const isStep = (e: EventName) => (STEPS as EventName[]).includes(e);
export const flowKey = (flow: Flow, step: EventName, day: string) => key("flow", flow, step, day);

/** The step where the largest share of visits stopped. Small numbers say nothing, so they are skipped. */
export function worstStep(steps: number[], least = 5): number | null {
  let worst: number | null = null;
  let share = 0;
  for (let i = 1; i < steps.length; i++) {
    const before = steps[i - 1]!;
    if (before < least) continue;
    const lost = (before - steps[i]!) / before;
    if (lost > share) { share = lost; worst = i; }
  }
  return worst;
}

/** Visits at each step. A route starts at the search, because opening the site has no route yet. */
export async function getFlows(range: Range, limit = 20): Promise<Record<Flow, FlowRow[]>> {
  const redis = getRedis();
  if (!redis) throw new Error("Redis is not available");
  const today = todayInIndia();
  const days = Array.from({ length: range }, (_, i) => addDays(today, -i));
  const p = redis.pipeline();
  for (const flow of FLOWS) for (const step of STEPS) p.zunion(range, ...days.map((d) => flowKey(flow, step, d)), "WITHSCORES");
  const out = (await run(p)) as string[][];
  return Object.fromEntries(FLOWS.map((flow, f) => {
    const rows = new Map<string, number[]>();
    STEPS.forEach((_, s) => {
      const flat = out[f * STEPS.length + s]!;
      for (let i = 0; i < flat.length; i += 2) {
        const row = rows.get(flat[i]!) ?? STEPS.map(() => 0);
        row[s] = Number(flat[i + 1]);
        rows.set(flat[i]!, row);
      }
    });
    const from = flow === "route" ? 1 : 0;
    return [flow, [...rows].map(([label, all]) => ({ label, steps: all.slice(from), worst: worstStep(all.slice(from)) })).sort((a, b) => b.steps[0]! - a.steps[0]!).slice(0, limit)];
  })) as Record<Flow, FlowRow[]>;
}
