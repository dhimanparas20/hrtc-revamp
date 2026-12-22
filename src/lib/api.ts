import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isBookableDate } from "./dates";
import { HrtcError } from "./hrtc/client";
import { allow } from "./rate-limit";
import { WeatherError } from "./weather/client";

const CHECK = "Check your search and try again.";
export const idSchema = z.string(CHECK).regex(/^\d{1,20}$/, CHECK);
export const dateSchema = z.string(CHECK).refine((v) => isBookableDate(v), "Choose a date within the next 60 days.");
export const timeSchema = z.string(CHECK).regex(/^\d{1,2}:\d{2}$/, CHECK);

const STATUS = { timeout: 504, unavailable: 502, changed: 502, unsupported: 422 } as const;

/** Personal lookups get a tighter limit, so ticket numbers cannot be guessed in bulk. */
const LIMITS = { search: 60, weather: 60, lookup: 10 } as const;

interface Options {
  cacheControl: string;
  scope?: keyof typeof LIMITS;
}

export async function respond<T>(req: Request, { cacheControl, scope = "search" }: Options, work: () => Promise<T>): Promise<Response> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await allow(scope, ip, LIMITS[scope]))) {
    return NextResponse.json(
      { error: { code: "rate_limited", message: "Too many searches. Wait a minute and try again." } },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } },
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
    if (error instanceof HrtcError) {
      console.error(`[hrtc] ${error.code}: ${error.message}`, error.cause ?? "");
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: STATUS[error.code], headers });
    }
    if (error instanceof WeatherError) {
      console.warn("[weather]", error.cause instanceof Error ? error.cause.message : error.message);
      return NextResponse.json({ error: { code: "unavailable", message: error.message } }, { status: 502, headers });
    }
    console.error("[api] unexpected error", error);
    return NextResponse.json({ error: { code: "internal", message: "Something went wrong. Try again." } }, { status: 500, headers });
  }
}
