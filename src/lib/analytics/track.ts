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

let detailsSent = false;

/** Sent once per page load. A value the server would refuse is left out, so it cannot lose the event. */
function deviceDetails(): Pick<TrackedEvent, "screen" | "lang" | "tz" | "net"> {
  if (detailsSent) return {};
  detailsSent = true;
  const keep = (value: string | undefined, rule: RegExp) => (value && rule.test(value) ? value : undefined);
  const net = (navigator as { connection?: { effectiveType?: string } }).connection?.effectiveType;
  return {
    screen: keep(`${screen.width}x${screen.height}`, /^\d{2,5}x\d{2,5}$/),
    lang: keep(navigator.language, /^[A-Za-z0-9-]{2,20}$/),
    tz: keep(Intl.DateTimeFormat().resolvedOptions().timeZone, /^[\w/+-]{2,40}$/),
    net: keep(net, /^(slow-2g|[234]g)$/) as TrackedEvent["net"],
  };
}

/** The random ID this browser is counted under, or null when it asks not to be. */
export function visitorId(): string | null {
  try {
    return (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl ? null : ids().v;
  } catch {
    return null;
  }
}

/** Records an event under a random visitor ID. It never throws and never delays the page. */
export function track(e: EventName, details: Details = {}): void {
  try {
    // A browser driven by a script is not a visitor.
    if (navigator.webdriver || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    const body = JSON.stringify({ ...ids(), e, ...deviceDetails(), ...details });
    if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  } catch {
    // Storage can be blocked. Analytics must never break the page.
  }
}

/** HRTC's bus types, limited to the characters the server accepts. */
export const busLabel = (type: string) => type.replace(/[^\w /().+&-]/g, "").trim().slice(0, 40) || undefined;
