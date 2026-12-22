import "server-only";
import { createHash } from "node:crypto";
import { generateVAPIDKeys, sendNotification, WebPushError } from "web-push";
import { key, later } from "../admin/keys";
import { CATEGORIES, LEVELS, reportEmoji, type Report, type Update } from "../alerts/types";
import { translate, type Lang } from "../i18n/translate";
import { getRedis } from "../redis";
import { RequestError } from "../request-error";
import { SITE_URL } from "../seo";
import type { PushMessage, SubscribeInput } from "./types";

type Saved = SubscribeInput["subscription"] & { reports: boolean; lang?: Lang };

const MAX_SUBSCRIBERS = 5_000;
const AT_ONCE = 50;
const REPORTS_EVERY_S = 300;
const subscribers = () => key("push", "subscribers");
const idOf = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex").slice(0, 32);

function db() {
  const redis = getRedis();
  if (!redis) throw new RequestError(503, "Notifications are not available right now. Try again later.");
  return redis;
}

/** From the environment, or made once and kept in Redis so that no setup is needed. */
async function vapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (publicKey && privateKey) return { publicKey, privateKey };
  const redis = db();
  const name = key("push", "keys");
  await redis.setnx(name, JSON.stringify(generateVAPIDKeys()));
  return JSON.parse((await redis.get(name))!) as { publicKey: string; privateKey: string };
}

export const getPublicKey = async () => (await vapidKeys()).publicKey;

export async function subscribe({ subscription, reports, lang }: SubscribeInput): Promise<void> {
  const redis = db();
  const id = idOf(subscription.endpoint);
  if (!(await redis.hexists(subscribers(), id)) && (await redis.hlen(subscribers())) >= MAX_SUBSCRIBERS) {
    throw new RequestError(503, "Notifications are full right now. Try again later.");
  }
  await redis.hset(subscribers(), id, JSON.stringify({ ...subscription, reports, lang } satisfies Saved));
}

export async function unsubscribe(endpoint: string): Promise<void> {
  await db().hdel(subscribers(), idOf(endpoint));
}

export const countSubscribers = () => db().hlen(subscribers());

async function send(message: (lang: Lang) => PushMessage, urgent: boolean, wants: (s: Saved) => boolean): Promise<void> {
  const redis = db();
  const [{ publicKey, privateKey }, all] = await Promise.all([vapidKeys(), redis.hgetall(subscribers())]);
  const queue = Object.entries(all).map(([id, raw]) => [id, JSON.parse(raw) as Saved] as const).filter(([, s]) => wants(s));
  const payloads = { en: JSON.stringify(message("en")), hi: JSON.stringify(message("hi")) };
  const gone: string[] = [];
  let failed = 0;
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
    for (let next = queue.pop(); next; next = queue.pop()) {
      const [id, { endpoint, keys, lang = "en" }] = next;
      try {
        await sendNotification({ endpoint, keys }, payloads[lang], {
          vapidDetails: { subject: SITE_URL, publicKey, privateKey }, TTL: 6 * 3600, urgency: urgent ? "high" : "normal", timeout: 8_000,
        });
      } catch (error) {
        // The browser turned notifications off or was removed.
        if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) gone.push(id);
        else failed++;
      }
    }
  }));
  if (gone.length) await redis.hdel(subscribers(), ...gone);
  if (failed) console.warn(`[push] ${failed} notifications could not be sent`);
}

const short = (text: string) => (text.length > 160 ? `${text.slice(0, 157)}...` : text);
const where = (a: Pick<Report, "from" | "to"> & { place?: string; bus?: string }) =>
  [a.bus && `Bus ${a.bus}`, [a.from?.name, a.to?.name].filter(Boolean).join(" to "), a.place].filter(Boolean).join(", ");

export function notifyUpdate(u: Update): void {
  later(() => send((lang) => {
    const hindi = lang === "hi";
    const route = translate(where(u), lang);
    const text = (hindi && u.textHi) || u.text;
    return { title: `${LEVELS[u.level].emoji} ${(hindi && u.titleHi) || u.title}`, body: short(route ? `${route}: ${text}` : text), url: "/alerts", tag: u.id };
  }, u.level === "urgent", () => true));
}

/** At most one every five minutes, so nobody can flood people's phones. The rest still show under the bell. */
export function notifyReport(r: Report): void {
  later(async () => {
    if ((await db().set(key("push", "recent"), 1, "EX", REPORTS_EVERY_S, "NX")) !== "OK") return;
    const label = r.kind === "found" ? "Found item" : r.kind === "lost" ? "Lost item" : CATEGORIES[r.category].label;
    await send((lang) => ({
      title: `${reportEmoji(r)} ${translate(label, lang)}`,
      body: short(`${translate(where(r), lang)}: ${r.text}`) + (r.verified ? "" : ` (${translate("Not verified", lang)})`),
      url: "/alerts", tag: r.id,
    }), false, (s) => s.reports);
  });
}
