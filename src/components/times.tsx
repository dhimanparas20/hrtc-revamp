"use client";

import { formatMoment } from "@/lib/dates";
import { setHour12, useClock } from "./clock";
import { useLang } from "./language";

export function ClockToggle() {
  const { hour12 } = useClock();
  const { t } = useLang();
  const label = t(hour12 ? "Use 24-hour times" : "Use 12-hour times");
  return (
    <button type="button" aria-label={label} title={label} onClick={() => setHour12(!hour12)}
      className="raised-sm grid size-11 shrink-0 place-items-center rounded-xl text-xs font-extrabold tabular-nums">
      {t(hour12 ? "12h" : "24h")}
    </button>
  );
}

/** A large time with a small AM or PM. */
export function BigTime({ value }: { value: string }) {
  const [digits, half] = useLang().time(value).split(" ");
  return <>{digits}{half && <span className="ml-1 text-xs">{half}</span>}</>;
}

export function Moment({ t }: { t: number }) {
  return <time dateTime={new Date(t).toISOString()} className="whitespace-nowrap">{useLang().time(formatMoment(t))}</time>;
}
