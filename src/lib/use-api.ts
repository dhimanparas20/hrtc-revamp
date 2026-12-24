"use client";

import { useCallback, useEffect, useState } from "react";

interface Settled<T> {
  key: string;
  data?: T;
  error?: string;
  /** The API's own error code, so the UI can tell a block from a breakage. */
  code?: string;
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
          throw Object.assign(new Error(body?.error?.message ?? "Something went wrong. Try again."), { code: body?.error?.code as string | undefined });
        }
        setSettled({ key, data: body as T });
      } catch (e) {
        if (controller.signal.aborted) return;
        const offline = e instanceof TypeError;
        setSettled({
          key,
          error: offline ? "You appear to be offline. Check your connection and try again." : (e as Error).message,
          code: offline ? undefined : (e as { code?: string }).code,
        });
      }
    })();
    return () => controller.abort();
  }, [url, key]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const current = settled?.key === key ? settled : null;
  return { data: current?.data, error: current?.error, code: current?.code, loading: key !== null && !current, reload };
}
