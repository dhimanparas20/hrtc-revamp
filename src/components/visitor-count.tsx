"use client";

import { useEffect, useState } from "react";
import type { VisitorStats } from "@/lib/analytics/stats";
import { useLang } from "./language";

const EVERY_MS = 30_000;

export function VisitorCount() {
  const { t } = useLang();
  const [stats, setStats] = useState<VisitorStats | null>(null);

  useEffect(() => {
    const load = () => {
      if (document.hidden) return;
      fetch("/api/stats").then((r) => (r.ok ? r.json() : null)).then((next: VisitorStats | null) => next && setStats(next)).catch(() => {});
    };
    // A short wait, so this visit has been counted.
    const first = setTimeout(load, 2_000);
    const timer = setInterval(load, EVERY_MS);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, []);

  // The height is kept while loading, so the page does not jump.
  return (
    <ul aria-label={t("Visitor counts")} className="mx-auto mt-5 flex min-h-11 max-w-6xl flex-wrap items-center justify-center gap-3 px-4 text-sm">
      {stats && ([["online", "online now"], ["today", "visitors today"]] as const).map(([field, label]) => (
        <li key={field} className="raised-sm inline-flex min-h-11 items-center gap-2 rounded-full px-4">
          {field === "online" && <span className="size-2.5 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden="true" />}
          <strong className="text-base font-extrabold tabular-nums">{stats[field].toLocaleString("en-IN")}</strong>
          <span className="text-muted">{t(label)}</span>
        </li>
      ))}
    </ul>
  );
}
