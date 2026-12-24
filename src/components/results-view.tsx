"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Pencil, } from "lucide-react";
import { track } from "@/lib/analytics/track";
import { addDays, formatDate, isBookableDate } from "@/lib/dates";
import { DEFAULT_ORDER, EMPTY_FILTERS, filterServices, groupServices, type Filters, type Order } from "@/lib/filters";
import type { BusService, Place, SearchResult } from "@/lib/hrtc/types";
import { HRTC_HOME } from "@/lib/hrtc/urls";
import { searchHref, type Trip } from "@/lib/trip";
import { useApi } from "@/lib/use-api";
import { arrivalHour } from "@/lib/weather/describe";
import { rememberTrip } from "@/lib/recent";
import type { WeatherReport } from "@/lib/weather/types";
import { RouteNotices } from "./alert-notices";
import { useAlerts } from "./alerts-context";
import { BusCard } from "./bus-card";
import { DateStrip } from "./date-strip";
import { NoBuses } from "./no-buses";
import { ResultFilters } from "./result-filters";
import { RouteSheet } from "./route-sheet";
import { SearchForm } from "./search-form";
import { SeatSheet } from "./seat-sheet";
import { useViewingCounts } from "./viewing";
import { WeatherPanel } from "./weather";
import { useLang } from "./language";

export function ResultsView({ trip, today }: { trip: Trip; today: string }) {
  const { t } = useLang();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [leg, setLeg] = useState<"onward" | "return">("onward");
  const isReturn = leg === "return" && trip.returnDate !== null;
  const from = isReturn ? trip.to : trip.from;
  const to = isReturn ? trip.from : trip.to;
  const date = isReturn ? trip.returnDate! : trip.date;

  // Separate requests, so slow or missing weather never holds up the buses.
  const weatherUrl = (place: Place) => `/api/weather?${new URLSearchParams({ place: place.id, date })}`;
  const fromWeather = useApi<WeatherReport>(weatherUrl(from));
  const toWeather = useApi<WeatherReport>(weatherUrl(to));

  useEffect(() => rememberTrip(trip), [trip]);

  const changeDay = (days: number) => goTo(addDays(date, days));
  function goTo(next: string) {
    const updated = isReturn
      ? { ...trip, returnDate: next }
      : { ...trip, date: next, returnDate: trip.returnDate && trip.returnDate < next ? next : trip.returnDate };
    router.replace(searchHref(updated), { scroll: false });
  }
  const canGo = (days: number) => {
    const next = addDays(date, days);
    return isBookableDate(next, today) && (!isReturn || next >= trip.date);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
      <div className="glass rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-x-2.5 text-xl leading-tight font-bold sm:text-2xl">
              <span>{t(from.name)}</span>
              <ArrowRight className="size-5 shrink-0 text-accent" aria-label={t("to")} />
              <span>{t(to.name)}</span>
            </h1>
            <button type="button" aria-expanded={editing} onClick={() => setEditing((v) => !v)} className="mt-1 inline-flex min-h-11 items-center gap-2 font-bold text-primary underline-offset-4 hover:underline">
              <Pencil className="size-4" aria-hidden="true" /> {editing ? t("Close search") : t("Change search")}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label={t("Previous day")} disabled={!canGo(-1)} onClick={() => changeDay(-1)} className="raised-sm grid size-11 place-items-center rounded-xl disabled:opacity-40"><ChevronLeft className="size-5" /></button>
            <p className="min-w-28 text-center font-bold">{t(formatDate(date))}</p>
            <button type="button" aria-label={t("Next day")} disabled={!canGo(1)} onClick={() => changeDay(1)} className="raised-sm grid size-11 place-items-center rounded-xl disabled:opacity-40"><ChevronRight className="size-5" /></button>
          </div>
        </div>
        <DateStrip date={date} today={today} earliest={isReturn ? trip.date : today} onPick={goTo} />
        {editing && <div className="mt-4 border-t border-line pt-5"><SearchForm today={today} initial={trip} /></div>}
      </div>

      {trip.returnDate && (
        <div className="mt-5">
          <div className="pressed grid grid-cols-2 gap-1.5 rounded-2xl p-1.5" role="group" aria-label={t("Journey")}>
            {([["onward", "Going", trip.date], ["return", "Coming back", trip.returnDate]] as const).map(([value, label, day]) => (
              <button key={value} type="button" aria-pressed={leg === value} onClick={() => setLeg(value)}
                className={`min-h-12 rounded-xl px-2 text-sm font-bold sm:text-base ${leg === value ? "bg-primary text-on-primary" : ""}`}>
                {t(label)} <span className="font-medium">{t(formatDate(day))}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">{t("Each direction is booked and paid for separately on HRTC.")}</p>
        </div>
      )}
      <WeatherPanel date={date} stops={[
        { label: "Leaving from", name: from.name, weather: fromWeather },
        { label: "Going to", name: to.name, weather: toWeather },
      ]} />
      <LegResults key={`${from.id}-${date}`} from={from} to={to} date={date} weather={toWeather.data} />
    </div>
  );
}

const PAGE = 20;

function LegResults({ from, to, date, weather }: { from: Place; to: Place; date: string; weather?: WeatherReport }) {
  const paused = useAlerts().feed?.paused;
  const { data, error, loading, reload, code } = useApi<SearchResult>(
    paused ? null : `/api/services?${new URLSearchParams({ from: from.id, to: to.id, date })}`,
  );
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [order, setOrder] = useState<Order>(DEFAULT_ORDER);
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<BusService | null>(null);
  const viewing = useViewingCounts(date, selected !== null);
  const [mapFor, setMapFor] = useState<BusService | null>(null);
  const { t, time } = useLang();
  const counted = useRef(false);
  useEffect(() => {
    if (counted.current || (!data && !error)) return;
    counted.current = true;
    const n = data?.services.length;
    track("search", { from: from.id, to: to.id, date, n, outcome: n === undefined ? "error" : n ? "ok" : "empty" });
  }, [data, error, from.id, to.id, date]);
  const visible = useMemo(() => filterServices(data?.services ?? [], filters, order), [data, filters, order]);
  const groups = groupServices(visible, order.group);
  // Paging runs through the groups in order.
  const shown = groups.map((g, i) => {
    const before = groups.slice(0, i).reduce((n, x) => n + x.services.length, 0);
    return { ...g, total: g.services.length, services: g.services.slice(0, Math.max(0, limit - before)) };
  }).filter((g) => g.services.length);

  if (paused) {
    return <HrtcBlockedCard />;
  }
  if (loading) {
    return (
      <div className="mt-6 grid gap-5" role="status">
        <span className="sr-only">{t("Loading buses from HRTC")}</span>
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-44 rounded-2xl sm:h-32" />)}
      </div>
    );
  }
  if (error || !data) {
    if (code === "blocked") return <HrtcBlockedCard onRetry={reload} />;
    return (
      <Message title="Buses could not be loaded" text={error ?? ""}>
        <button type="button" onClick={reload} className="btn btn-primary">{t("Try again")}</button>
        <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="btn raised-sm">{t("Open HRTC")}</a>
      </Message>
    );
  }
  if (!data.services.length) {
    return (
      <>
        <RouteNotices from={from} to={to} buses={[]} />
        <Message title="No buses on this date" text={data.notice ?? t("HRTC has no online services for this route and date. Try another day or a nearby stop.")} />
        <NoBuses from={from} to={to} date={date} />
      </>
    );
  }

  return (
    <>
    <RouteNotices from={from} to={to} buses={data.services.map((s) => s.number)} />
    <section aria-label={t("Bus results")} className="mt-6">
      <ResultFilters services={data.services} filters={filters} order={order} shown={visible.length} onRefresh={reload}
        onFilters={(next) => { setFilters(next); setLimit(PAGE); }} onOrder={(next) => { setOrder(next); setLimit(PAGE); }} />
      {visible.length ? (
        <>
          {shown.map((g) => (
            <div key={g.label} className="mb-7 last:mb-0">
              {g.label && <h2 className="mb-3 text-lg font-bold">{time(g.label)} <span className="font-sans text-sm font-semibold text-muted">{t(`${g.total} ${g.total === 1 ? "bus" : "buses"}`)}</span></h2>}
              <ul className="grid gap-5">
                {g.services.map((s) => <li key={`${s.serviceId}-${s.departure}`}><BusCard service={s} from={from} to={to} viewing={viewing[s.serviceId] ?? 0} date={date} arrival={weather?.status === "ok" ? arrivalHour(s, date, weather.hours) : null} arrivalPlace={weather?.status === "ok" ? weather.place.split(",")[0]! : ""} onSelect={() => setSelected(s)} onMap={() => setMapFor(s)} /></li>)}
              </ul>
            </div>
          ))}
          {visible.length > limit && (
            <div className="mt-6 text-center">
              <p className="mb-3 text-sm text-muted">{t(`Showing ${limit} of ${visible.length}`)}</p>
              <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="btn raised-sm">{t(`Show ${Math.min(PAGE, visible.length - limit)} more`)}</button>
            </div>
          )}
        </>
      ) : (
        <Message title="No buses match these filters" text="Remove a filter to see more departures.">
          <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="btn btn-primary">{t("Clear filters")}</button>
        </Message>
      )}
      {mapFor && <RouteSheet service={mapFor} from={from} to={to} onClose={() => setMapFor(null)} />}
      {selected?.booking && (
        <SeatSheet key={selected.serviceId} service={selected} from={from} to={to} date={date} onClose={() => setSelected(null)} />
      )}
    </section>
    </>
  );
}

function Message({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  const { t } = useLang();
  return (
    <div className="raised mt-6 rounded-3xl p-8 text-center" role="status">
      <h2 className="text-xl font-bold">{t(title)}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{t(text)}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

/** Shown when HRTC is blocking other websites, or the admin has paused the whole search. */
function HrtcBlockedCard({ onRetry }: { onRetry?: () => void }) {
  const { t } = useLang();
  return (
    <Message
      title="HRTC is blocking other websites"
      text="HRTC now requires searches to happen on its own website, so we cannot show its buses here. We are sorry — please search and book on HRTC's website."
    >
      <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="btn btn-primary">{t("Search on HRTC's website")}<ExternalLink className="size-4" aria-hidden="true" /></a>
      {onRetry && <button type="button" onClick={onRetry} className="btn raised-sm">{t("Try again")}</button>}
    </Message>
  );
}
