import { formatDate } from "@/lib/dates";
import { describe } from "@/lib/weather/describe";
import type { HourWeather, WeatherReport } from "@/lib/weather/types";
import { useLang } from "./language";

export interface WeatherState { data?: WeatherReport; loading: boolean }

/** Emoji font sizes differ between systems, so the box is fixed. */
function Emoji({ children, className }: { children: string; className: string }) {
  return <span className={`grid shrink-0 place-items-center leading-none ${className}`} aria-hidden="true">{children}</span>;
}

export function WeatherPanel({ date, stops }: { date: string; stops: { label: string; name: string; weather: WeatherState }[] }) {
  const { t } = useLang();
  return (
    <section aria-label={t(`Weather on ${formatDate(date)}`)} className="mt-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {stops.map((s) => <StopWeather key={s.label} {...s} date={date} />)}
      </div>
      <p className="mt-2 text-xs text-muted">
        {t("Weather by ")}<a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">Open-Meteo</a>. {t("Forecasts can change.")}
      </p>
    </section>
  );
}

function StopWeather({ label, name, date, weather: { data, loading } }: { label: string; name: string; date: string; weather: WeatherState }) {
  const { t, time } = useLang();
  if (loading) return <div role="status" className="skeleton h-37 rounded-2xl"><span className="sr-only">{t(`Loading weather for ${name}`)}</span></div>;
  if (data?.status !== "ok") {
    return (
      <div className="glass flex min-h-37 flex-col justify-center rounded-2xl p-4">
        <p className="text-sm font-bold text-muted">{t(label)}</p>
        <p className="font-bold">{t(name)}</p>
        <p className="mt-1 text-sm text-muted">
          {data?.status === "too-early" ? t(`The forecast for ${formatDate(date)} opens on ${formatDate(data.opens)}.`)
            : data?.status === "unknown-place" ? t("We do not have weather for this stop.")
            : t("Weather is not available right now.")}
        </p>
      </div>
    );
  }
  const { day, place } = data;
  const { emoji, text } = describe(day.code);
  const facts = [
    ["Feels like", t(`${day.feelsMin}° to ${day.feelsMax}°`)],
    ["Rain or snow", day.rain === null ? t("Not known") : `${day.rain}%`],
    ["Wind", t(`${day.wind} km/h`)],
    ["Daylight", time(`${day.sunrise} to ${day.sunset}`)],
  ];
  return (
    <div className="glass min-h-37 min-w-0 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <Emoji className="size-12 text-4xl">{emoji}</Emoji>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-muted">{t(label)}</p>
          <p className="truncate font-bold" title={t(place)}>{t(place)}</p>
          <p className="text-sm">{t(text)}</p>
        </div>
        <p className="shrink-0 text-right font-display text-2xl font-bold tabular-nums">
          <span className="sr-only">{t("High ")}</span>{day.max}°
          <span className="block text-base text-muted"><span className="sr-only">{t("Low ")}</span>{day.min}°</span>
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-4 gap-y-1 border-t border-line pt-2.5 text-sm">
        {facts.map(([term, value]) => (
          <div key={term} className="flex flex-wrap justify-between gap-x-2"><dt className="text-muted">{t(term!)}</dt><dd className="font-bold tabular-nums">{value}</dd></div>
        ))}
      </dl>
    </div>
  );
}

export function ArrivalWeather({ hour, place }: { hour: HourWeather; place: string }) {
  const { t } = useLang();
  const { emoji, text } = describe(hour.code, hour.isDay);
  return (
    <p className="flex items-center gap-2.5 text-sm">
      <Emoji className="size-7 text-xl">{emoji}</Emoji>
      <span>
        <b>{t(`${hour.temp}° and ${text.toLowerCase()}`)}</b> {t(`when you reach ${place}`)}
        <span className="text-muted">, {t(`feels like ${hour.feels}°`)}{hour.rain !== null && hour.rain >= 20 && `, ${t(`${hour.rain}% chance of ${isSnow(hour.code) ? "snow" : "rain"}`)}`}</span>
      </span>
    </p>
  );
}

const isSnow = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86;
