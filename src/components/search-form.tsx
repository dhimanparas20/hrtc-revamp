"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, LoaderCircle, Search } from "lucide-react";
import { addDays, BOOKING_WINDOW_DAYS } from "@/lib/dates";
import type { Place } from "@/lib/hrtc/types";
import { HRTC_HOME } from "@/lib/hrtc/urls";
import { searchHref, type Trip } from "@/lib/trip";
import { useApi } from "@/lib/use-api";
import { PlaceCombobox } from "./place-combobox";
import { QuickSearches, type PopularList } from "./quick-searches";
import { useAlerts } from "./alerts-context";
import { useLang } from "./language";

interface Props { today: string; initial?: Trip; popular?: PopularList }

/** The search section. While the admin has paused booking, searching is off here too. */
export function SearchForm(props: Props) {
  const paused = useAlerts().feed?.paused;
  if (paused) return <SearchPausedNotice />;
  return <SearchFields {...props} />;
}

/** Replaces the whole search form while booking is paused. */
function SearchPausedNotice() {
  const { t } = useLang();
  return (
    <div role="alert" className="raised rounded-2xl p-6 text-center sm:p-8">
      <h2 className="text-xl font-bold">{t("Searching is paused")}</h2>
      <p className="mx-auto mt-2 max-w-lg text-muted">{t("HRTC is not letting other websites load its buses right now. We are sorry for the trouble — please search and book on HRTC's own website.")}</p>
      <div className="mt-5 flex justify-center">
        <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="btn btn-primary">{t("Search on HRTC's website")}</a>
      </div>
    </div>
  );
}

function SearchFields({ today, initial, popular }: Props) {
  const { t } = useLang();
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [from, setFrom] = useState<Place | null>(initial?.from ?? null);
  const [to, setTo] = useState<Place | null>(initial?.to ?? null);
  const [date, setDate] = useState(initial?.date ?? today);
  const [returnDate, setReturnDate] = useState(initial?.returnDate ?? "");
  const [submitted, setSubmitted] = useState(false);

  const origins = useApi<Place[]>("/api/places");
  const destinations = useApi<Place[]>(from ? `/api/places/${from.id}/destinations` : null);
  const last = addDays(today, BOOKING_WINDOW_DAYS);

  const errors = {
    from: from ? undefined : t("Choose where you are leaving from"),
    to: !to ? t("Choose where you are going")
      : from?.id === to.id ? t("Choose a different stop")
      : destinations.data && !destinations.data.some((p) => p.id === to.id) ? t("HRTC has no direct bus to this stop") : undefined,
    date: date >= today && date <= last ? undefined : t("Choose a date in the next 60 days"),
    returnDate: !returnDate || (returnDate >= date && returnDate <= last) ? undefined : t("Return must be on or after departure"),
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!from || !to || Object.values(errors).some(Boolean)) return;
    startTransition(() => router.push(searchHref({ from, to, date, returnDate: returnDate || null })));
  }

  const dateField = (id: string, label: string, value: string, set: (v: string) => void, min: string, error?: string, picks?: React.ReactNode) => (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">{t(label)}</label>
      <div className={`pressed flex min-h-13 flex-wrap items-center gap-1 rounded-xl p-1 ${submitted && error ? "border-accent!" : ""}`}>
        <input
          id={id} type="date" value={value} min={min} max={last}
          aria-invalid={Boolean(submitted && error)}
          onChange={(e) => set(e.target.value)}
          className="h-11 min-w-36 flex-1 appearance-none rounded-lg bg-transparent px-2.5 text-base font-semibold"
        />
        {picks}
      </div>
      {submitted && error && <p className="mt-1.5 text-sm font-semibold text-accent">{t(error)}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate aria-label={t("Search buses")}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,2.5fr)]">
        <div className="relative grid gap-4 sm:grid-cols-2">
          <div className="min-w-0 sm:pr-3">
          <PlaceCombobox
            label="From" placeholder="Search a stop" value={from} onChange={setFrom}
            places={origins.data} loading={origins.loading} loadError={origins.error} onRetry={origins.reload}
            error={submitted ? errors.from : undefined}
          />
          </div>
          <button
            type="button" aria-label={t("Swap from and to")} disabled={!from && !to}
            onClick={() => { setFrom(to); setTo(from); }}
            className="raised-sm absolute top-[4.35rem] right-3 z-10 grid size-11 place-items-center rounded-full text-primary sm:top-8 sm:right-auto sm:left-1/2 sm:-translate-x-1/2"
          >
            <ArrowLeftRight className="size-4 rotate-90 sm:rotate-0" aria-hidden="true" />
          </button>
          <div className="min-w-0 sm:pl-3">
            <PlaceCombobox
              label="To" placeholder="Search a stop" value={to} onChange={setTo}
              places={destinations.data} loading={destinations.loading} loadError={destinations.error} onRetry={destinations.reload}
              disabledHint={from ? undefined : t("Choose From first")}
              error={submitted ? errors.to : undefined}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] md:items-start">
          {dateField(`${id}-date`, "Departure date", date, setDate, today, errors.date, (
            <div role="group" aria-label={t("Quick dates")} className="flex grow gap-1 sm:grow-0">
              {([["Today", today], ["Tomorrow", addDays(today, 1)]] as const).map(([label, day]) => (
                <button key={label} type="button" aria-pressed={date === day} onClick={() => setDate(day)}
                  className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-bold ${date === day ? "bg-primary text-on-primary" : "raised-sm"}`}>
                  {t(label)}
                </button>
              ))}
            </div>
          ))}
          {dateField(`${id}-return`, "Return (optional)", returnDate, setReturnDate, date || today, errors.returnDate)}
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary h-13 lg:col-span-2 lg:w-72 lg:justify-self-center">
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Search className="size-5" aria-hidden="true" />}
          {t("Search buses")}
        </button>
      </div>
      {popular && <QuickSearches today={today} popular={popular} onPick={(a, b) => { setFrom(a); setTo(b); }} />}
    </form>
  );
}
