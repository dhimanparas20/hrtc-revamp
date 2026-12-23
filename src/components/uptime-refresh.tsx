"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const EVERY_MS = 10 * 60_000;

/** Runs a check when one is due, then shows it. */
export function UptimeRefresh() {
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
  return null;
}
