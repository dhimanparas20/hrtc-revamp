"use client";

import { matchesRoute } from "@/lib/alerts/types";
import type { Place } from "@/lib/hrtc/types";
import { HRTC_HOME } from "@/lib/hrtc/urls";
import { ReportCard, UpdateCard } from "./alert-cards";
import { useAlerts } from "./alerts-context";
import { useLang } from "./language";

/** Urgent updates, shown on the home page without opening the bell. */
export function UrgentNotices() {
  const urgent = useAlerts().feed?.updates.filter((u) => u.level === "urgent").slice(0, 2);
  if (!urgent?.length) return null;
  return <div className="mx-auto mt-6 grid max-w-6xl gap-4 px-4 sm:px-6" role="status">{urgent.map((u) => <UpdateCard key={u.id} update={u} />)}</div>;
}

/** On every public page while the admin has paused booking. */
export function PausedNotice() {
  const { t } = useLang();
  const paused = useAlerts().feed?.paused;
  if (!paused) return null;
  return (
    <div role="alert" className="paused-notice relative z-10 mx-auto mt-3 w-full max-w-6xl px-3">
      <div className="flex items-start gap-3 rounded-2xl bg-accent px-4 py-3 text-bg">
        <span className="text-xl leading-tight" aria-hidden="true">⏸️</span>
        <p className="font-semibold">
          <b>{t("Booking is paused.")}</b> {t("HRTC is not letting other websites load its buses right now, so searching here is paused too. We are sorry — please search and book on HRTC's own website.")}{" "}
          <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="underline underline-offset-4">{t("Open HRTC's website")}</a>
        </p>
      </div>
    </div>
  );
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
