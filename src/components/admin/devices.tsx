"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { readIgnore, setIgnore, visitorId } from "@/lib/analytics/track";
import type { Result } from "./forms";

const nothing = () => () => {};

/** Works on the browser it is opened in, so each phone or computer is switched on its own. */
export function CountThisDevice({ action }: { action: (id: string | null, ignore: boolean) => Promise<Result> }) {
  const saved = useSyncExternalStore(nothing, readIgnore, () => null);
  const [changed, setChanged] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const ignored = changed ?? saved;
  if (ignored === null) return <div className="h-11" />;
  async function toggle() {
    const next = !ignored;
    setBusy(true);
    // Read before switching off, while the browser still has an ID to give.
    const id = next ? visitorId() : null;
    const kept = setIgnore(next);
    setChanged(next);
    const result = await action(id ?? kept, next).catch(() => null);
    setMessage(result?.ok ? result.message : "Saved in this browser only. Redis could not be reached.");
    setBusy(false);
  }
  return (
    <div>
      <label className="flex min-h-11 items-center gap-3 font-bold">
        <input type="checkbox" role="switch" checked={ignored} disabled={busy} onChange={toggle} className="size-5 shrink-0 accent-primary" />
        Do not count my visits from this browser
      </label>
      <p aria-live="polite" className="text-sm font-semibold text-primary">{message}</p>
      <p className="mt-1 text-sm text-muted">Turn this on once in each browser you use. For another device, open it under <Link href="/admin/visitors" className="underline underline-offset-4">Visitors</Link> and choose Do not count.</p>
    </div>
  );
}
