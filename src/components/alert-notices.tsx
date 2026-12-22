"use client";

import { matchesRoute } from "@/lib/alerts/types";
import type { Place } from "@/lib/hrtc/types";
import { ReportCard, UpdateCard } from "./alert-cards";
import { useAlerts } from "./alerts-context";
import { useLang } from "./language";

/** Urgent updates, shown on the home page without opening the bell. */
export function UrgentNotices() {
  const urgent = useAlerts().feed?.updates.filter((u) => u.level === "urgent").slice(0, 2);
  if (!urgent?.length) return null;
  return <div className="mx-auto mt-6 grid max-w-6xl gap-4 px-4 sm:px-6" role="status">{urgent.map((u) => <UpdateCard key={u.id} update={u} />)}</div>;
}

/** Alerts about this route or one of its buses. */
export function RouteNotices({ from, to, buses }: { from: Place; to: Place; buses: string[] }) {
  const { t } = useLang();
  const { feed } = useAlerts();
  if (!feed) return null;
  const about = (item: Parameters<typeof matchesRoute>[0]) => matchesRoute(item, from.id, to.id, buses);
  const updates = feed.updates.filter((u) => u.level === "urgent" || about(u));
  const reports = feed.reports.filter((r) => r.category !== "lost_found" && about(r)).slice(0, 4);
  if (!updates.length && !reports.length) return null;
  return (
    <section aria-label={t("Alerts for this route")} className="mt-6">
      <h2 className="mb-3 text-lg font-bold">{t("Alerts for this route")}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {updates.map((u) => <UpdateCard key={u.id} update={u} />)}
        {reports.map((r) => <ReportCard key={r.id} report={r} compact />)}
      </div>
    </section>
  );
}
