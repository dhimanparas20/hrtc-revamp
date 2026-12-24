import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { guardFor, SLOW_SHARE } from "./admin/guard";
import { count } from "./admin/metrics";
import { isBookableDate } from "./dates";
import { HrtcError } from "./hrtc/client";
import { allow } from "./rate-limit";
import { clientIp } from "./request";
import { RequestError } from "./request-error";
import { WeatherError } from "./weather/client";

const CHECK = "Check your search and try again.";
export const idSchema = z.string(CHECK).regex(/^\d{1,20}$/, CHECK);
export const dateSchema = z.string(CHECK).refine((v) => isBookableDate(v), "Choose a date within the next 60 days.");
export const timeSchema = z.string(CHECK).regex(/^\d{1,2}:\d{2}$/, CHECK);

const STATUS = { timeout: 504, unavailable: 502, changed: 502, unsupported: 422, blocked: 503 } as const;

const MINUTE = 60_000;
const SEARCHES = "Too many searches. Wait a minute and try again.";
/** Personal lookups get a tighter limit, so ticket numbers cannot be guessed in bulk. */
const LIMITS = {
  search: { max: 60, windowMs: MINUTE, message: SEARCHES },
  weather: { max: 60, windowMs: MINUTE, message: SEARCHES },
  map: { max: 30, windowMs: MINUTE, message: "Too many requests. Wait a minute and try again." },
  lookup: { max: 10, windowMs: MINUTE, message: SEARCHES },
  viewing: { max: 120, windowMs: MINUTE, message: "Too many requests. Wait a minute and try again." },
  stats: { max: 60, windowMs: MINUTE, message: "Too many requests. Wait a minute and try again." },
  alerts: { max: 120, windowMs: MINUTE, message: "Too many requests. Wait a minute and try again." },
  vote: { max: 20, windowMs: MINUTE, message: "Too many requests. Wait a minute and try again." },
  report: { max: 8, windowMs: 60 * MINUTE, message: "You have sent several messages. Try again in an hour." },
  push: { max: 30, windowMs: MINUTE, message: "Too many requests. Wait a minute and try again." },
  feedback: { max: 5, windowMs: 60 * MINUTE, message: "You have sent several messages. Try again in an hour." },
} as const;

/** Stops other websites from posting here through a visitor's browser. */
export function fromThisSite(req: Request): void {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") throw new RequestError(403, "This request came from another site.");
}

interface Options {
  cacheControl: string;
  scope?: keyof typeof LIMITS;
}

export async function respond<T>(req: Request, { cacheControl, scope = "search" }: Options, work: () => Promise<T>): Promise<Response> {
  count(`api:${scope}`);
  const { max, windowMs, message: limited } = LIMITS[scope];
  const ip = clientIp(req.headers);
  const guard = await guardFor(ip);
  // Alerts and feedback stay open, so someone limited by mistake can still say so.
  if (guard === "block" && scope !== "feedback" && scope !== "alerts") {
    count("error:blocked");
    return NextResponse.json(
      { error: { code: "blocked", message: "Access from your network is paused for now. If this is a mistake, send us feedback." } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const share = guard === "slow" ? Math.max(1, Math.floor(max / SLOW_SHARE)) : max;
  if (!(await allow(scope, ip, share, windowMs))) {
    count("error:rate_limited");
    return NextResponse.json(
      { error: { code: "rate_limited", message: limited } },
      { status: 429, headers: { "Retry-After": String(windowMs / 1000), "Cache-Control": "no-store" } },
    );
  }
  try {
    return NextResponse.json(await work(), { headers: { "Cache-Control": cacheControl } });
  } catch (error) {
    const headers = { "Cache-Control": "no-store" };
    if (error instanceof z.ZodError) {
      const message = error.issues[0]?.message ?? CHECK;
      return NextResponse.json({ error: { code: "invalid", message } }, { status: 400, headers });
    }
    if (error instanceof RequestError) {
      return NextResponse.json({ error: { code: "refused", message: error.message } }, { status: error.status, headers });
    }
    if (error instanceof HrtcError) {
      count(`error:${error.code}`, { area: "HRTC", code: error.code, message: error.message });
      console.error(`[hrtc] ${error.code}: ${error.message}`, error.cause ?? "");
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: STATUS[error.code], headers });
    }
    if (error instanceof WeatherError) {
      count("error:weather", { area: "Weather", code: "unavailable", message: error.message });
      console.warn("[weather]", error.cause instanceof Error ? error.cause.message : error.message);
      return NextResponse.json({ error: { code: "unavailable", message: error.message } }, { status: 502, headers });
    }
    // Only the type. A message could hold something a visitor typed.
    count("error:internal", { area: "App", code: "internal", message: error instanceof Error ? error.name : "Unknown error" });
    console.error("[api] unexpected error", error);
    return NextResponse.json({ error: { code: "internal", message: "Something went wrong. Try again." } }, { status: 500, headers });
  }
}
