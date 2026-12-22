import { z } from "zod";

/** Only the browsers' own push services. The server sends requests to these addresses, so nothing else is allowed. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /^([a-z0-9-]+\.)+push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)+notify\.windows\.com$/];

export function isPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && PUSH_HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}

const code = (max: number) => z.string().regex(/^[\w-]+={0,2}$/).max(max);
const endpoint = z.string().max(1_000).refine(isPushEndpoint, "This browser's notification service is not supported.");

export const subscribeSchema = z.object({
  subscription: z.object({ endpoint, keys: z.object({ p256dh: code(120), auth: code(40) }) }),
  /** Also send reports from travellers, not only alerts from the admin. */
  reports: z.boolean(),
  lang: z.enum(["en", "hi"]).default("en"),
});
export const unsubscribeSchema = z.object({ endpoint });
export type SubscribeInput = z.infer<typeof subscribeSchema>;

export interface PushMessage { title: string; body: string; url: string; tag: string }
