"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const EVERY_MS = 10 * 60_000;
const RUNNING_MS = 60_000;

/** Runs a check when one is due, then shows it. Reloads every minute while a release or test is running. */
export function UptimeRefresh({ running }: { running: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const check = () => {
      if (document.hidden) return;
      fetch("/api/uptime").then((r) => (r.ok ? r.json() : null)).then((r: { checked: boolean } | null) => r?.checked && router.refresh()).catch(() => {});
    };
    check();
    const timer = setInterval(check, EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => !document.hidden && router.refresh(), RUNNING_MS);
    return () => clearInterval(timer);
  }, [router, running]);
  return null;
}
