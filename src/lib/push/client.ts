import type { SubscribeInput } from "./types";

export type PushSupport = "yes" | "install-first" | "no";
const REPORTS = "pahadi-push-reports";

/** Safari on iPhone and iPad allows notifications only for a site opened from the Home Screen. */
export function pushSupport(): PushSupport {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (apple && !installed) return "install-first";
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window ? "yes" : "no";
}

export function wantsReports(): boolean {
  try {
    return localStorage.getItem(REPORTS) === "1";
  } catch {
    return false;
  }
}

function bytes(base64url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function call(method: "GET" | "POST" | "DELETE", body?: object): Promise<{ key?: string }> {
  const res = await fetch("/api/push", { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  const json = (await res.json().catch(() => null)) as { key?: string; error?: { message: string } } | null;
  if (!res.ok || !json) throw new Error(json?.error?.message ?? "Something went wrong. Try again.");
  return json;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  return (await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription()) ?? null;
}

/** Browsers wait forever when a network blocks their notification service, as some offices do. */
function inTime<T>(work: Promise<T>): Promise<T> {
  return Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Your browser's notification service did not answer. Try another network, such as mobile data.")), 20_000))]);
}

/** Subscribes, or refreshes an existing subscription. Permission must already be granted. */
export async function turnOn(reports: boolean, lang: "en" | "hi"): Promise<void> {
  const { key } = await call("GET");
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;
  const wanted = bytes(key!);
  let subscription = await pushManager.getSubscription();
  const used = subscription?.options.applicationServerKey;
  if (subscription && used && new Uint8Array(used).join() !== wanted.join()) {
    // The server's key changed, so the old subscription can no longer receive anything.
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await inTime(pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted }));
  await call("POST", { subscription: subscription.toJSON() as SubscribeInput["subscription"], reports, lang });
  try {
    localStorage.setItem(REPORTS, reports ? "1" : "0");
  } catch {
    // The server has the choice.
  }
}

export async function turnOff(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  // If this fails, the server drops the address the next time it sends.
  await call("DELETE", { endpoint }).catch(() => {});
}
