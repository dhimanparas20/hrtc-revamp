"use client";

import { useCallback, useEffect, useState } from "react";

interface Settled<T> {
  key: string;
  data?: T;
  error?: string;
}

/** Loads JSON from our API. Pass null to wait. Old responses never replace newer ones. */
export function useApi<T>(url: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const key = url ? `${attempt}|${url}` : null;

  useEffect(() => {
    if (!url || !key) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        const body = await res.json().catch(() => null);
        if (!res.ok || body === null) {
          throw new Error(body?.error?.message ?? "Something went wrong. Try again.");
        }
        setSettled({ key, data: body as T });
      } catch (e) {
        if (controller.signal.aborted) return;
        const offline = e instanceof TypeError;
        setSettled({ key, error: offline ? "You appear to be offline. Check your connection and try again." : (e as Error).message });
      }
    })();
    return () => controller.abort();
  }, [url, key]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const current = settled?.key === key ? settled : null;
  return { data: current?.data, error: current?.error, loading: key !== null && !current, reload };
}
