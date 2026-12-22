import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { audit } from "../admin/audit";
import { key, run, unlink, VISITOR_TTL_S } from "../admin/keys";
import { getRedis } from "../redis";
import { RequestError } from "../request-error";
import { checkFeedback, KINDS, type FeedbackInput } from "./types";

export interface Feedback extends FeedbackInput { id: string; t: number }
export type FeedbackView = "new" | "done";

const MAX_ITEMS = 2_000;
const item = (id: string) => key("feedback", id);
const list = (view: FeedbackView) => key("feedback-list", view);

function db() {
  const redis = getRedis();
  if (!redis) throw new RequestError(503, "Feedback is not available right now. Try again later.");
  return redis;
}

export async function saveFeedback(input: FeedbackInput, ip: string): Promise<void> {
  const problem = Object.values(checkFeedback(input))[0];
  if (problem) throw new RequestError(400, problem);
  const redis = db();
  const text = input.text.trim();
  const same = createHash("sha256").update(`${ip}\nfeedback\n${text.toLowerCase()}`).digest("hex").slice(0, 32);
  if ((await redis.set(key("repeat", same), 1, "EX", 3600, "NX")) !== "OK") throw new RequestError(409, "You have already sent this.");
  const now = Date.now();
  const saved: Feedback = { id: randomUUID(), t: now, kind: input.kind, name: input.name.trim(), email: input.email.trim(), text };
  const oldest = now - VISITOR_TTL_S * 1000;
  const out = await run(redis.multi()
    .set(item(saved.id), JSON.stringify(saved), "EX", VISITOR_TTL_S)
    .zadd(list("new"), now, saved.id)
    .zremrangebyscore(list("new"), 0, oldest)
    .zremrangebyscore(list("done"), 0, oldest)
    .zcard(list("new")));
  const extra = Number(out.at(-1)) - MAX_ITEMS;
  if (extra > 0) await unlink(redis, (await redis.zpopmin(list("new"), extra)).filter((_, i) => i % 2 === 0).map(item));
}

export const countNewFeedback = (): Promise<number> => db().zcount(list("new"), Date.now() - VISITOR_TTL_S * 1000, "+inf");

export async function listFeedback(view: FeedbackView, page: number, size: number): Promise<{ items: Feedback[]; total: number }> {
  const redis = db();
  const [ids, total] = await Promise.all([redis.zrevrange(list(view), (page - 1) * size, page * size - 1), redis.zcard(list(view))]);
  const raw = ids.length ? await redis.mget(...ids.map(item)) : [];
  return { items: raw.flatMap((r) => (r ? [JSON.parse(r) as Feedback] : [])), total };
}

export async function handleFeedback(id: string, action: "done" | "reopen" | "delete"): Promise<void> {
  const redis = db();
  const raw = await redis.get(item(id));
  if (!raw) throw new RequestError(404, "This message no longer exists.");
  const saved = JSON.parse(raw) as Feedback;
  const change = redis.multi().zrem(list("new"), id).zrem(list("done"), id);
  if (action === "delete") change.unlink(item(id));
  else change.zadd(list(action === "done" ? "done" : "new"), saved.t, id);
  await run(change);
  await audit({ done: "Marked feedback as done", reopen: "Reopened feedback", delete: "Deleted feedback" }[action], KINDS[saved.kind].short);
}
