"use client";

import { CalendarPlus } from "lucide-react";
import { googleCalendarUrl, icsFile, type CalendarTrip } from "@/lib/calendar";
import { useLang } from "./language";

export function CalendarLinks({ trip }: { trip: CalendarTrip }) {
  const { t } = useLang();
  const google = googleCalendarUrl(trip);
  if (!google) return null;
  function download() {
    const url = URL.createObjectURL(new Blob([icsFile(trip)!], { type: "text/calendar;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `hrtc-bus-${trip.date}.ics` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return (
    <section className="raised mt-5 rounded-2xl p-5 text-left">
      <h4 className="flex items-center gap-2 font-bold"><CalendarPlus className="size-5 text-primary" aria-hidden="true" />{t("Paid? Add the trip to your calendar")}</h4>
      <p className="mt-1 text-sm text-muted">{t("Adds the bus, seat and boarding point. Names and contact details are left out.")}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <a href={google} target="_blank" rel="noreferrer" className="btn raised-sm text-sm">{t("Google Calendar")}</a>
        <button type="button" onClick={download} className="btn raised-sm text-sm">{t("Apple or other calendar")}</button>
      </div>
    </section>
  );
}
