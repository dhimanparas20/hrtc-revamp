"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/admin", "Overview"], ["/admin/visitors", "Visitors"], ["/admin/searches", "Searches"], ["/admin/funnel", "Funnel"], ["/admin/activity", "Activity"], ["/admin/alerts", "Alerts"], ["/admin/feedback", "Feedback"], ["/admin/hrtc", "HRTC health"], ["/admin/cache", "Cache"], ["/admin/system", "System"]] as const;

export function AdminNav({ pending, feedback }: { pending: number; feedback: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1.5 overflow-x-auto py-1 [scrollbar-width:none]">
      {LINKS.map(([href, text]) => {
        const on = href === "/admin" ? path === href : path.startsWith(href);
        const badge = href === "/admin/alerts" ? pending : href === "/admin/feedback" ? feedback : 0;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`btn shrink-0 px-3 text-sm ${on ? "btn-primary" : "hover:underline"}`}>
            {text}{badge > 0 && <span className="rounded-full bg-accent px-1.5 text-xs text-bg">{badge}<span className="sr-only"> to review</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}
