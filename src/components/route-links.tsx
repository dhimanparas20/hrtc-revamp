"use client";

import Link from "next/link";
import { routeTitle, type Route } from "@/lib/routes";
import { useLang } from "./language";

export function RouteLinks({ routes }: { routes: Route[] }) {
  const { t } = useLang();
  return (
    <ul className="grid gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
      {routes.map((r) => <li key={r.slug}><Link href={`/buses/${r.slug}`} className="raised-sm flex min-h-12 items-center rounded-xl px-4 py-2 font-bold hover:text-primary">{t(routeTitle(r))}</Link></li>)}
    </ul>
  );
}
