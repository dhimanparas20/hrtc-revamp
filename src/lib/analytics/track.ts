import type { EventName, TrackedEvent } from "./events";

type Details = Omit<TrackedEvent, "v" | "s" | "e">;

const VISITOR = "pahadi-visitor";
const VISIT = "pahadi-visit";
const IDLE_MS = 30 * 60_000;

function newId(): string {
  // randomUUID needs HTTPS or localhost.
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = [...b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function ids() {
  const now = Date.now();
  const visitor = localStorage.getItem(VISITOR) ?? newId();
  const [saved, last] = (localStorage.getItem(VISIT) ?? "").split("|");
  const visit = saved && now - Number(last) < IDLE_MS ? saved : newId();
  localStorage.setItem(VISITOR, visitor);
  localStorage.setItem(VISIT, `${visit}|${now}`);
  return { v: visitor, s: visit };
}

/** Records an anonymous event. It never throws and never delays the page. */
export function track(e: EventName, details: Details = {}): void {
  try {
    if ((navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    const body = JSON.stringify({ ...ids(), e, ...details });
    if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  } catch {
    // Storage can be blocked. Analytics must never break the page.
  }
}

/** HRTC's bus types, limited to the characters the server accepts. */
export const busLabel = (type: string) => type.replace(/[^\w /().+&-]/g, "").trim().slice(0, 40) || undefined;
