"use client";

import { useEffect, useRef } from "react";
import { addDays, formatDate, isBookableDate } from "@/lib/dates";
import { useLang } from "./language";

interface Props {
  date: string;
  today: string;
  /** The return trip cannot be before the way out. */
  earliest: string;
  onPick: (date: string) => void;
}

/** A week of dates, starting up to two days before the one shown. */
export function stripDays(date: string, today: string, earliest: string): string[] {
  const floor = earliest > today ? earliest : today;
  const start = addDays(date, -2) < floor ? floor : addDays(date, -2);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => isBookableDate(d, today));
}

export function DateStrip({ date, today, earliest, onPick }: Props) {
  const { t } = useLang();
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Moves only this row, never the page.
    const el = row.current;
    const on = el?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [date]);
  return (
    <div ref={row} role="group" aria-label={t("Travel date")} className="relative -mx-1 mt-4 flex gap-2.5 overflow-x-auto px-1 py-2 [scrollbar-width:none]">
      {stripDays(date, today, earliest).map((d) => {
        const [weekday, day] = formatDate(d).split(", ");
        const on = d === date;
        return (
          <button key={d} type="button" aria-pressed={on} onClick={() => !on && onPick(d)}
            className={`min-h-14 min-w-20 flex-1 shrink-0 rounded-xl px-3 py-1.5 text-center ${on ? "bg-primary text-on-primary" : "raised-sm"}`}>
            <span className={`block text-xs font-semibold ${on ? "" : "text-muted"}`}>{d === today ? t("Today") : d === addDays(today, 1) ? t("Tomorrow") : t(weekday!)}</span>
            <span className="block text-sm font-bold whitespace-nowrap">{t(day ?? d)}</span>
          </button>
        );
      })}
    </div>
  );
}
