"use client";

import Link from "next/link";
import { CalendarDays, Route } from "lucide-react";
import type { Connection, OpenDay } from "@/lib/connections";
import { formatDate } from "@/lib/dates";
import { formatDuration, rupees } from "@/lib/filters";
import type { Place } from "@/lib/hrtc/types";
import { searchHref } from "@/lib/trip";
import { useApi } from "@/lib/use-api";
import { useLang } from "./language";

/** Shown under "No buses on this date": other days, and routes with one change. */
export function NoBuses({ from, to, date }: { from: Place; to: Place; date: string }) {
  const { t, time } = useLang();
  const url = (kind: string) => `/api/alternatives?${new URLSearchParams({ from: from.id, to: to.id, date, kind })}`;
  const days = useApi<{ checked: number; days: OpenDay[] }>(url("days"));
  const hubs = useApi<{ connections: Connection[] }>(url("hubs"));
  const wait = <div role="status"><span className="sr-only">{t("Checking HRTC")}</span><div className="skeleton h-20 rounded-2xl" /></div>;

  return (
    <div className="mt-6 grid items-start gap-5 md:grid-cols-2">
      <section className="raised min-w-0 rounded-2xl p-5">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><CalendarDays className="size-5 text-primary" aria-hidden="true" />{t("Days with direct buses")}</h2>
        {days.loading ? wait : days.error || !days.data?.checked ? <p className="text-muted">{t("Other days could not be checked.")}</p>
          : !days.data.days.length ? <p className="text-muted">{t("No direct buses on the days near this one.")}</p> : (
            <ul className="grid gap-2.5">
              {days.data.days.map((d) => (
                <li key={d.date}>
                  <Link href={searchHref({ from, to, date: d.date, returnDate: null })} className="raised-sm flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 font-bold">
                    <span>{t(formatDate(d.date))}</span><span className="text-sm text-primary">{t(`${d.buses} ${d.buses === 1 ? "bus" : "buses"}`)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </section>
      <section className="raised min-w-0 rounded-2xl p-5">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Route className="size-5 text-primary" aria-hidden="true" />{t("Change buses on the way")}</h2>
        {hubs.loading ? wait : hubs.error ? <p className="text-muted">{t("Connections could not be checked.")}</p>
          : !hubs.data?.connections.length ? <p className="text-muted">{t("No good connection found on this date.")}</p> : (
            <>
              <ul className="grid gap-4">
                {hubs.data.connections.map((c) => (
                  <li key={c.hub.id} className="pressed rounded-xl p-4">
                    <p className="font-bold">{t(`Change at ${c.hub.name}`)}</p>
                    <p className="text-sm text-muted">{t(formatDuration(c.totalMinutes))} {t("in all")}, {t(formatDuration(c.waitMinutes))} {t("wait")}, {rupees(c.first.fare + c.second.fare)}</p>
                    <ol className="mt-2 grid gap-2">
                      {([[from, c.hub, c.first], [c.hub, to, c.second]] as const).map(([a, b, leg], i) => (
                        <li key={i}>
                          <Link href={searchHref({ from: a, to: b, date, returnDate: null })} className="raised-sm flex min-h-12 flex-wrap items-center justify-between gap-x-3 rounded-xl px-3 py-2 text-sm font-semibold">
                            <span className="min-w-0">{t(a.name)} → {t(b.name)}</span><b className="whitespace-nowrap">{time(leg.departure)} - {time(leg.arrival)}</b>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-muted">{t("These are two separate tickets. HRTC does not hold the second bus if the first is late. Check seats on both before you pay.")}</p>
            </>
          )}
      </section>
    </div>
  );
}
