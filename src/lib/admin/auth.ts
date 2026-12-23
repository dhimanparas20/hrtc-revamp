import "server-only";
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getRedis, warnRedis } from "../redis";
import { clientContext } from "../request";
import { audit } from "./audit";
import { adminEmails } from "./google";
import { key, run, scan, unlink } from "./keys";

const COOKIE = "pahadi_admin";
const SESSION_S = 12 * 3600;

const sessionKey = (token: string) => key("session", createHash("sha256").update(token).digest("hex"));

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const emails = adminEmails(process.env.ADMIN_EMAIL);
  return clientId && clientSecret && emails.length ? { clientId, clientSecret, emails } : null;
}

export const LOGIN_ERRORS = {
  "not-configured": "Sign-in is not set up.",
  "no-database": "Redis could not be reached. Check REDIS_URL and try again.",
  "not-allowed": "That Google account is not an admin.",
  failed: "Google sign-in did not finish. Try again.",
};
export type LoginError = keyof typeof LOGIN_ERRORS;

/** Starts a session for an email Google has already verified. */
export async function startSession(email: string): Promise<LoginError | null> {
  const config = googleConfig();
  if (!config) return "not-configured";
  const redis = getRedis();
  if (!redis) return "no-database";
  const from = clientContext(await headers());
  const where = [`${from.browser} on ${from.os}`, from.city, from.country].filter(Boolean).join(", ");
  try {
    if (!config.emails.includes(email)) {
      await audit("Failed sign-in", where);
      return "not-allowed";
    }
    const token = randomBytes(32).toString("base64url");
    await run(redis.multi().set(sessionKey(token), email, "EX", SESSION_S));
    (await cookies()).set(COOKIE, token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: SESSION_S,
    });
    await audit("Signed in", where);
    return null;
  } catch (error) {
    warnRedis(error);
    return "no-database";
  }
}

export const isAdmin = cache(async (): Promise<boolean> => {
  const token = (await cookies()).get(COOKIE)?.value;
  const config = googleConfig();
  if (!token || !config) return false;
  try {
    // Taking an email off ADMIN_EMAIL ends its sessions at once.
    const saved = await getRedis()?.get(sessionKey(token));
    return config.emails.includes(saved ?? "");
  } catch (error) {
    warnRedis(error);
    return false;
  }
});

/** Every admin page and action calls this itself. A layout check alone does not protect them. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  jar.delete({ name: COOKIE, path: "/admin" });
  if (token) await getRedis()?.del(sessionKey(token)).catch(warnRedis);
}

export async function countSessions(): Promise<number> {
  const redis = getRedis();
  return redis ? (await scan(redis, key("session", "*"))).length : 0;
}

export async function endAllSessions(): Promise<void> {
  const redis = getRedis();
  if (redis) await unlink(redis, await scan(redis, key("session", "*")));
}
