"use client";

import { useEffect, useState } from "react";
import { visitorId } from "@/lib/analytics/track";

// Matches BEAT_MS on the server, which the browser cannot import.
const BEAT_MS = 20_000;
const POLL_MS = 15_000;

/** Counts this browser on a bus for as long as the caller stays mounted. */
export function useViewingBus(date: string, service: string) {
  useEffect(() => {
    const visitor = visitorId();
    if (!visitor) return;
    const send = (leave?: boolean) =>
      void fetch("/api/viewing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, service, visitor, leave }), keepalive: true }).catch(() => {});
    const gone = () => send(true);
    send();
    const timer = setInterval(send, BEAT_MS);
    window.addEventListener("pagehide", gone);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", gone);
      gone();
    };
  }, [date, service]);
}

/** How many people have each bus open. Asks again when `open` changes, so closing a bus updates at once. */
export function useViewingCounts(date: string, open: boolean): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    const load = () => {
      if (document.hidden) return;
      fetch(`/api/viewing?date=${date}`).then((r) => (r.ok ? r.json() : null)).then((next: Record<string, number> | null) => next && setCounts(next)).catch(() => {});
    };
    const first = setTimeout(load, 800);
    const timer = setInterval(load, POLL_MS);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [date, open]);
  return counts;
}
