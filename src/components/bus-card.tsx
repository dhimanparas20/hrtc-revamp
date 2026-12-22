import { MapPinned } from "lucide-react";
import type { BusService } from "@/lib/hrtc/types";
import { formatDuration, rupees } from "@/lib/filters";
import type { HourWeather } from "@/lib/weather/types";
import { BigTime } from "./times";
import { ArrivalWeather } from "./weather";
import { useLang } from "./language";

interface Props {
  service: BusService;
  arrival: HourWeather | null;
  arrivalPlace: string;
  onSelect: () => void;
  onMap: () => void;
}

export function BusCard({ service: s, arrival, arrivalPlace, onSelect, onMap }: Props) {
  const { t, time } = useLang();
  const soldOut = s.seats <= 0;
  return (
    <article className="raised grid gap-4 rounded-2xl p-4 sm:p-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1.4fr)_auto] md:items-center md:gap-7">
      <div className="flex items-center gap-3">
        <p className="font-display text-3xl font-bold whitespace-nowrap tabular-nums"><BigTime value={s.departure} /></p>
        <div className="min-w-14 flex-1 text-center text-xs font-bold text-muted">
          {t(formatDuration(s.durationMinutes))}
          <div className="mt-1 flex items-center gap-1" aria-hidden="true">
            <span className="size-2 rounded-full bg-primary" /><span className="h-0.5 flex-1 bg-line" /><span className="size-2 rotate-45 bg-accent" />
          </div>
        </div>
        <p className="font-display text-3xl font-bold whitespace-nowrap tabular-nums">
          <BigTime value={s.arrival} />
          {s.booking && s.booking.arrivalDay > 0 && <sup className="ml-0.5 text-xs text-accent">+{s.booking.arrivalDay}<span className="sr-only"> {t("day")}</span></sup>}
        </p>
      </div>
      <div className="min-w-0">
        <h2 className="font-sans text-base font-extrabold">{t(s.busType)}</h2>
        <p className="mt-0.5 text-sm font-semibold text-muted">{t(`${s.origin} to ${s.destination}`)}</p>
        {s.via && <p className="mt-0.5 text-sm wrap-anywhere text-muted">{t(`Via ${s.via}`)}</p>}
        <p className="mt-0.5 text-sm text-muted">{t(`Service ${s.number}`)}{s.depot && `, ${t(`${s.depot} depot`)}`}</p>
        {s.mapped && (
          <button type="button" onClick={onMap} aria-label={t(`View route of the ${time(s.departure)} ${t(s.busType)}`)} className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary underline-offset-4 hover:underline">
            <MapPinned className="size-4" aria-hidden="true" /> {t("View route")} <span className="rounded-md bg-accent px-1.5 py-0.5 text-xs font-bold text-bg">{t("BETA")}</span>
          </button>
        )}
      </div>
      <div className="flex items-center justify-between gap-5 border-t border-line pt-4 md:border-0 md:pt-0">
        <div className="md:text-right">
          <p className="text-2xl font-extrabold tabular-nums">{rupees(s.fare)}</p>
          <p className={`text-sm font-bold ${s.seats < 10 ? "text-accent" : "text-primary"}`}>{soldOut ? t("Sold out") : t(`${s.seats} seats left`)}</p>
        </div>
        {s.booking
          ? <button type="button" disabled={soldOut} onClick={onSelect} className="btn btn-primary" aria-label={t(`Choose seats on the ${time(s.departure)} ${t(s.busType)}`)}>{t("Choose seats")}</button>
          : <p className="max-w-32 text-sm font-semibold text-muted">{t("Sold at HRTC counters only")}</p>}
      </div>
      {arrival && (
        <div className="border-t border-line pt-3 md:col-span-3">
          <ArrivalWeather hour={arrival} place={arrivalPlace} />
        </div>
      )}
    </article>
  );
}
