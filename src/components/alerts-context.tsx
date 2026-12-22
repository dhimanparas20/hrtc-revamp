"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { Feed, Report } from "@/lib/alerts/types";

const REFRESH_MS = 2 * 60_000;
const SEEN = "pahadi-alerts-seen";
const SEEN_EVENT = "pahadi-alerts-seen";

interface Alerts {
  feed: Feed | null;
  error: boolean;
  unread: number;
  refresh: () => void;
  markSeen: () => void;
  /** Shows a visitor their own report at once, before the cached list catches up. */
  add: (report: Report) => void;
}

const Context = createContext<Alerts | null>(null);
export const useAlerts = () => useContext(Context)!;

function subscribe(onChange: () => void) {
  addEventListener("storage", onChange);
  addEventListener(SEEN_EVENT, onChange);
  return () => {
    removeEventListener("storage", onChange);
    removeEventListener(SEEN_EVENT, onChange);
  };
}
function readSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN)) || 0;
  } catch {
    return 0;
  }
}

export function AlertsProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState<Feed | null>(null);
  const [error, setError] = useState(false);
  const [mine, setMine] = useState<Report[]>([]);
  const [attempt, setAttempt] = useState(0);
  const seen = useSyncExternalStore(subscribe, readSeen, () => Infinity);

  const admin = usePathname().startsWith("/admin");

  useEffect(() => {
    if (admin) return;
    let stopped = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/alerts");
        if (!res.ok) throw new Error();
        const next = (await res.json()) as Feed;
        if (!stopped) { setLoaded(next); setError(false); }
      } catch {
        if (!stopped) setError(true);
      }
    };
    void load();
    const timer = setInterval(load, REFRESH_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [attempt, admin]);

  const feed = useMemo(() => {
    if (!loaded) return null;
    const known = new Set(loaded.reports.map((r) => r.id));
    return { ...loaded, reports: [...mine.filter((r) => !known.has(r.id)), ...loaded.reports] };
  }, [loaded, mine]);
  const unread = feed ? [...feed.updates, ...feed.reports].filter((a) => a.t > seen).length : 0;

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);
  const markSeen = useCallback(() => {
    try {
      localStorage.setItem(SEEN, String(Date.now()));
    } catch {
      // Without storage the badge simply stays.
    }
    dispatchEvent(new Event(SEEN_EVENT));
  }, []);
  const add = useCallback((report: Report) => setMine((list) => [report, ...list]), []);
  const value = useMemo(() => ({ feed, error, unread, refresh, markSeen, add }), [feed, error, unread, refresh, markSeen, add]);
  return <Context value={value}>{children}</Context>;
}
