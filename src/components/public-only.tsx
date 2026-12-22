"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics/track";

/** The admin panel has its own header, and its pages are not tracked. */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  return usePathname().startsWith("/admin") ? null : children;
}

let referrerSent = false;

export function PageViews() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith("/admin")) return;
    let ref: string | undefined;
    let utm: string | undefined;
    if (!referrerSent) {
      referrerSent = true;
      try {
        const host = new URL(document.referrer).hostname;
        if (host !== location.hostname && /^[a-z0-9.-]{1,80}$/.test(host)) ref = host;
      } catch {
        // No referrer.
      }
      const source = new URLSearchParams(location.search).get("utm_source");
      if (source && /^[\w.-]{1,40}$/.test(source)) utm = source;
    }
    track("view", { path: path.slice(0, 200), ref, utm });
  }, [path]);
  return null;
}
