import "server-only";
import { z } from "zod";
import { cached } from "../cache";

/** The repository is private, so its commit titles and links must never reach the public page. Only results and times do. */
const REPO = "dhimanparas20/hrtc-revamp";
/** Never served stale, or a finished release would still show as running. */
const POLICY = { freshMs: 45_000, staleMs: 0 };

export type Outcome = "ok" | "failed" | "running" | "other";
export interface Run { t: number; outcome: Outcome }
export interface Delivery { deploy: Run | null; tests: Run[]; outside: { ok: number; failed: number } }

const runs = z.object({ workflow_runs: z.array(z.object({ status: z.string().nullable(), conclusion: z.string().nullable(), created_at: z.string() })) });
const status = z.object({ statuses: z.array(z.object({ context: z.string(), state: z.string(), updated_at: z.string() })) });
type Runs = z.infer<typeof runs>;

export const outcomeOf = (state: string | null, conclusion: string | null): Outcome =>
  state !== "completed" ? "running" : conclusion === "success" ? "ok" : conclusion === "failure" || conclusion === "timed_out" ? "failed" : "other";

export function toDelivery(tests: Runs, outside: Runs, commit: z.infer<typeof status>): Delivery {
  const toRuns = (list: Runs) => list.workflow_runs.map((r): Run => ({ t: Date.parse(r.created_at), outcome: outcomeOf(r.status, r.conclusion) }));
  const watched = toRuns(outside);
  const vercel = commit.statuses.find((s) => /vercel/i.test(s.context));
  return {
    deploy: vercel ? { t: Date.parse(vercel.updated_at), outcome: vercel.state === "success" ? "ok" : vercel.state === "pending" ? "running" : "failed" } : null,
    tests: toRuns(tests),
    outside: { ok: watched.filter((r) => r.outcome === "ok").length, failed: watched.filter((r) => r.outcome === "failed").length },
  };
}

async function ask<T>(token: string, path: string, schema: z.ZodType<T>, missing?: T): Promise<T> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "pahadi-bus", Authorization: `Bearer ${token}` },
    cache: "no-store", signal: AbortSignal.timeout(6_000),
  });
  // A workflow does not exist until it is first pushed.
  if (res.status === 404 && missing) return missing;
  if (!res.ok) throw new Error(`GitHub responded with status ${res.status}`);
  return schema.parse(await res.json());
}

/** Null when GITHUB_TOKEN is not set or GitHub cannot be read, so nothing is made up. */
export async function getDelivery(): Promise<Delivery | null> {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) return null;
  const none: Runs = { workflow_runs: [] };
  try {
    return await cached("github", POLICY, async () => toDelivery(...await Promise.all([
      ask(token, "actions/workflows/ci.yml/runs?branch=main&per_page=5", runs, none),
      ask(token, "actions/workflows/uptime.yml/runs?per_page=100", runs, none),
      ask(token, "commits/main/status", status),
    ])));
  } catch (error) {
    console.warn("[uptime] GitHub status unavailable:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}
