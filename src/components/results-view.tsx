"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, Pencil, RefreshCw } from "lucide-react";
import { addDays, formatDate, isBookableDate } from "@/lib/dates";
import { EMPTY_FILTERS, filterServices, KINDS, SORTS, TIMES, type Filters } from "@/lib/filters";
import type { BusService, Place, SearchResult } from "@/lib/hrtc/types";
import { HRTC_HOME } from "@/lib/hrtc/urls";
import { searchHref, type Trip } from "@/lib/trip";
import { useApi } from "@/lib/use-api";
import { arrivalHour } from "@/lib/weather/describe";
import type { WeatherReport } from "@/lib/weather/types";
import { BusCard } from "./bus-card";
import { SearchForm } from "./search-form";
import { SeatSheet } from "./seat-sheet";
import { WeatherPanel } from "./weather";

export function ResultsView({ trip, today }: { trip: Trip; today: string }) {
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

  function changeDay(days: number) {
    const next = addDays(date, days);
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
              <span>{from.name}</span>
              <ArrowRight className="size-5 shrink-0 text-accent" aria-label="to" />
              <span>{to.name}</span>
            </h1>
            <button type="button" aria-expanded={editing} onClick={() => setEditing((v) => !v)} className="mt-1 inline-flex min-h-11 items-center gap-2 font-bold text-primary underline-offset-4 hover:underline">
              <Pencil className="size-4" aria-hidden="true" /> {editing ? "Close search" : "Change search"}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous day" disabled={!canGo(-1)} onClick={() => changeDay(-1)} className="raised-sm grid size-11 place-items-center rounded-xl disabled:opacity-40"><ChevronLeft className="size-5" /></button>
            <p className="min-w-28 text-center font-bold">{formatDate(date)}</p>
            <button type="button" aria-label="Next day" disabled={!canGo(1)} onClick={() => changeDay(1)} className="raised-sm grid size-11 place-items-center rounded-xl disabled:opacity-40"><ChevronRight className="size-5" /></button>
          </div>
        </div>
        {editing && <div className="mt-4 border-t border-line pt-5"><SearchForm today={today} initial={trip} /></div>}
      </div>

      {trip.returnDate && (
        <div className="mt-5">
          <div className="pressed grid grid-cols-2 gap-1.5 rounded-2xl p-1.5" role="group" aria-label="Journey">
            {([["onward", "Going", trip.date], ["return", "Coming back", trip.returnDate]] as const).map(([value, label, day]) => (
              <button key={value} type="button" aria-pressed={leg === value} onClick={() => setLeg(value)}
                className={`min-h-12 rounded-xl px-2 text-sm font-bold sm:text-base ${leg === value ? "bg-primary text-on-primary" : ""}`}>
                {label} <span className="font-medium">{formatDate(day)}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">Each direction is booked and paid for separately on HRTC.</p>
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

const chip = (on: boolean) =>
  `min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${on ? "bg-primary text-on-primary border border-transparent" : "raised-sm"}`;

function LegResults({ from, to, date, weather }: { from: Place; to: Place; date: string; weather?: WeatherReport }) {
  const { data, error, loading, reload } = useApi<SearchResult>(
    `/api/services?${new URLSearchParams({ from: from.id, to: to.id, date })}`,
  );
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [selected, setSelected] = useState<BusService | null>(null);
  const visible = useMemo(() => filterServices(data?.services ?? [], filters), [data, filters]);
  const kinds = KINDS.filter(([k]) => data?.services.some((s) => s.kind === k));
  const toggle = <K extends "kinds" | "times">(key: K, value: Filters[K][number]) =>
    setFilters((f) => {
      const list = f[key] as string[];
      return { ...f, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });

  if (loading) {
    return (
      <div className="mt-6 grid gap-5" role="status">
        <span className="sr-only">Loading buses from HRTC</span>
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-44 rounded-2xl sm:h-32" />)}
      </div>
    );
  }
  if (error || !data) {
    return (
      <Message title="Buses could not be loaded" text={error ?? ""}>
        <button type="button" onClick={reload} className="btn btn-primary">Try again</button>
        <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="btn raised-sm">Open HRTC</a>
      </Message>
    );
  }
  if (!data.services.length) {
    return <Message title="No buses on this date" text={data.notice ?? "HRTC has no online services for this route and date. Try another day or a nearby stop."} />;
  }

  return (
    <section aria-label="Bus results" className="mt-6">
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Filters">
        {kinds.length > 1 && kinds.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filters.kinds.includes(value)} onClick={() => toggle("kinds", value)} className={chip(filters.kinds.includes(value))}>{label}</button>
        ))}
        {TIMES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filters.times.includes(value)} onClick={() => toggle("times", value)} className={chip(filters.times.includes(value))}>{label}</button>
        ))}
      </div>
      <div className="mt-3 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="font-bold">{visible.length} {visible.length === 1 ? "bus" : "buses"}</p>
        <div className="flex items-center gap-2.5">
          <label className="flex items-center gap-2 text-sm font-bold">
            <span className="hidden sm:inline">Sort by</span>
            <select aria-label="Sort by" value={filters.sort} onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as Filters["sort"] }))} className="raised-sm h-11 rounded-xl px-3 text-base">
              {SORTS.map(([value, label]) => <option key={value} value={value} className="bg-surface">{label}</option>)}
            </select>
          </label>
          <button type="button" onClick={reload} aria-label="Refresh seats and fares" className="raised-sm grid size-11 place-items-center rounded-xl"><RefreshCw className="size-4" /></button>
        </div>
      </div>
      {visible.length ? (
        <ul className="grid gap-5">
          {visible.map((s) => <li key={`${s.serviceId}-${s.departure}`}><BusCard service={s} arrival={weather?.status === "ok" ? arrivalHour(s, date, weather.hours) : null} arrivalPlace={weather?.status === "ok" ? weather.place.split(",")[0]! : ""} onSelect={() => setSelected(s)} /></li>)}
        </ul>
      ) : (
        <Message title="No buses match these filters" text="Remove a filter to see more departures.">
          <button type="button" onClick={() => setFilters((f) => ({ ...EMPTY_FILTERS, sort: f.sort }))} className="btn btn-primary">Clear filters</button>
        </Message>
      )}
      {selected?.booking && (
        <SeatSheet key={selected.serviceId} service={selected} from={from} to={to} date={date} onClose={() => setSelected(null)} />
      )}
    </section>
  );
}

function Message({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="raised mt-6 rounded-3xl p-8 text-center" role="status">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{text}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
