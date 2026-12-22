"use client";

import { useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { CATEGORIES, CATEGORY_IDS, type Category } from "@/lib/alerts/types";
import { ReportCard, UpdateCard } from "./alert-cards";
import { useAlerts } from "./alerts-context";
import { NotifyToggle } from "./notify-toggle";
import { ReportForm } from "./report-form";
import { useLang } from "./language";

const chip = (on: boolean) => `min-h-11 shrink-0 rounded-full px-3.5 text-sm font-bold ${on ? "border border-transparent bg-primary text-on-primary" : "raised-sm"}`;

const PAGE = 20;

/** The list and the report form. Used by the bell panel and the alerts page. */
export function AlertsView() {
  const { t } = useLang();
  const { feed, error, refresh } = useAlerts();
  const [chosen, setTab] = useState<"updates" | "reports" | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [reporting, setReporting] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  if (reporting) {
    return (
      <>
        <button type="button" onClick={() => setReporting(false)} className="mb-3 inline-flex min-h-11 items-center gap-2 font-bold text-primary"><ArrowLeft className="size-4" aria-hidden="true" /> {t("Back to alerts")}</button>
        <h2 className="mb-4 text-xl font-bold">{t("Report an issue")}</h2>
        <ReportForm onDone={() => { setReporting(false); setTab("reports"); setCategory(null); }} />
      </>
    );
  }
  if (!feed) {
    return error
      ? <Empty emoji="📡" title="Alerts could not be loaded"><button type="button" onClick={refresh} className="btn btn-primary mt-4">{t("Try again")}</button></Empty>
      : <div role="status" className="grid gap-4"><span className="sr-only">{t("Loading alerts")}</span>{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>;
  }
  const tab = chosen ?? (feed.updates.length || !feed.reports.length ? "updates" : "reports");
  const present = CATEGORY_IDS.filter((c) => feed.reports.some((r) => r.category === c));
  const reports = feed.reports.filter((r) => !category || r.category === category);

  return (
    <>
      {feed.reporting && (
        <button type="button" onClick={() => setReporting(true)} className="btn btn-primary mb-4 h-12 w-full"><Plus className="size-5" aria-hidden="true" /> {t("Report an issue")}</button>
      )}
      <NotifyToggle />
      <div role="group" aria-label={t("Show")} className="pressed grid grid-cols-2 gap-1 rounded-2xl p-1.5">
        {([["updates", "Updates", feed.updates.length], ["reports", "Reports", feed.reports.length]] as const).map(([id, label, n]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setLimit(PAGE); }} className={`btn px-2 text-sm ${tab === id ? "btn-primary" : ""}`}>{t(`${label} (${n})`)}</button>
        ))}
      </div>
      <p className="mt-2.5 text-sm text-muted">{tab === "updates" ? t("Posted by Pahadi Bus.") : t("Posted by travellers. Check before you rely on them.")}</p>
      {tab === "reports" && present.length > 1 && (
        <div role="group" aria-label={t("Type of report")} className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 py-2 [scrollbar-width:none]">
          <button type="button" aria-pressed={!category} onClick={() => { setCategory(null); setLimit(PAGE); }} className={chip(!category)}>{t("All")}</button>
          {present.map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => { setCategory(c); setLimit(PAGE); }} className={chip(category === c)}>
              <span aria-hidden="true">{CATEGORIES[c].emoji}</span> {t(CATEGORIES[c].label)}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 grid gap-4">
        {tab === "updates" ? feed.updates.slice(0, limit).map((u) => <UpdateCard key={u.id} update={u} />) : reports.slice(0, limit).map((r) => <ReportCard key={r.id} report={r} />)}
        {(tab === "updates" ? feed.updates : reports).length > limit && <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="btn raised-sm justify-self-center">{t("Show more")}</button>}
        {tab === "updates" && !feed.updates.length && <Empty emoji="🔔" title="No updates right now" />}
        {tab === "reports" && !reports.length && <Empty emoji="🛣️" title="No reports right now" />}
      </div>
    </>
  );
}

function Empty({ emoji, title, children }: { emoji: string; title: string; children?: React.ReactNode }) {
  const { t } = useLang();
  return <div className="raised rounded-2xl p-7 text-center"><p className="text-3xl" aria-hidden="true">{emoji}</p><h3 className="mt-2 font-bold">{t(title)}</h3>{children}</div>;
}
