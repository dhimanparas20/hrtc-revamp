import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getRedis, warnRedis } from "../redis";
import { clientContext, clientIp, hashIp } from "../request";
import { audit } from "./audit";
import { key, run, scan, unlink } from "./keys";

const COOKIE = "pahadi_admin";
const SESSION_S = 12 * 3600;
const LOCK_S = 15 * 60;
const MAX_ATTEMPTS = 5;
export const MIN_PASSWORD = 12;

const sha = (value: string) => createHash("sha256").update(value).digest();
const sessionKey = (token: string) => key("session", sha(token).toString("hex"));

function credentials() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  return email && password && password.length >= MIN_PASSWORD ? { email, password } : null;
}

export const isConfigured = () => credentials() !== null;

let print: { source: string; value: string } | undefined;
/** Saved with each session, so changing the email or password signs everyone out. */
function fingerprint({ email, password }: { email: string; password: string }): string {
  const source = `${email}\n${password}`;
  if (print?.source !== source) print = { source, value: scryptSync(password, `pahadi-admin:${email}`, 32).toString("hex") };
  return print.value;
}

export type LoginError = "not-configured" | "no-database" | "locked" | "wrong";

export async function login(email: string, password: string): Promise<LoginError | null> {
  const expected = credentials();
  if (!expected) return "not-configured";
  const redis = getRedis();
  if (!redis) return "no-database";
  const h = await headers();
  const attempts = key("login", hashIp(clientIp(h)));
  try {
    const [tries] = await run(redis.multi().incr(attempts).expire(attempts, LOCK_S));
    if (Number(tries) > MAX_ATTEMPTS) return "locked";
    // Both are always compared, so timing does not show which one was wrong.
    const emailOk = timingSafeEqual(sha(email.trim().toLowerCase()), sha(expected.email));
    const passwordOk = timingSafeEqual(sha(password), sha(expected.password));
    const from = clientContext(h);
    const where = [`${from.browser} on ${from.os}`, from.city, from.country].filter(Boolean).join(", ");
    if (!emailOk || !passwordOk) {
      await audit("Failed sign-in", where);
      return "wrong";
    }
    const token = randomBytes(32).toString("base64url");
    await run(redis.multi().set(sessionKey(token), fingerprint(expected), "EX", SESSION_S).del(attempts));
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
  const expected = credentials();
  if (!token || !expected) return false;
  try {
    const saved = await getRedis()?.get(sessionKey(token));
    return Boolean(saved) && timingSafeEqual(sha(saved!), sha(fingerprint(expected)));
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
