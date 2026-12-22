"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, LoaderCircle, Search } from "lucide-react";
import { addDays, BOOKING_WINDOW_DAYS } from "@/lib/dates";
import type { Place } from "@/lib/hrtc/types";
import { searchHref, type Trip } from "@/lib/trip";
import { useApi } from "@/lib/use-api";
import { PlaceCombobox } from "./place-combobox";

const SHIMLA = { id: "1497338854193", name: "SHIMLA ISBT TUTIKANDI" };
const DELHI = { id: "1497516974425", name: "DELHI ISBT KASHMIRI GATE" };
const MANALI = { id: "1497339724869", name: "MANALI" };
const CHANDIGARH = { id: "1497953751052", name: "CHANDIGARH 43" };
const POPULAR: [string, Place, Place][] = [
  ["Shimla to Delhi", SHIMLA, DELHI],
  ["Delhi to Manali", DELHI, MANALI],
  ["Chandigarh to Shimla", CHANDIGARH, SHIMLA],
];

export function SearchForm({ today, initial, popular = false }: { today: string; initial?: Trip; popular?: boolean }) {
  const router = useRouter();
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
    from: from ? undefined : "Choose where you are leaving from",
    to: !to ? "Choose where you are going"
      : from?.id === to.id ? "Choose a different stop"
      : destinations.data && !destinations.data.some((p) => p.id === to.id) ? "HRTC has no direct bus to this stop" : undefined,
    date: date >= today && date <= last ? undefined : "Choose a date in the next 60 days",
    returnDate: !returnDate || (returnDate >= date && returnDate <= last) ? undefined : "Return must be on or after departure",
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!from || !to || Object.values(errors).some(Boolean)) return;
    startTransition(() => router.push(searchHref({ from, to, date, returnDate: returnDate || null })));
  }

  const dateField = (label: string, value: string, set: (v: string) => void, min: string, error?: string) => (
    <div className="min-w-0">
      <label className="block text-sm font-bold">
        <span className="mb-1.5 block">{label}</span>
        <input
          type="date" value={value} min={min} max={last}
          aria-invalid={Boolean(submitted && error)}
          onChange={(e) => set(e.target.value)}
          className="pressed h-13 w-full min-w-0 appearance-none rounded-xl px-3.5 text-base font-semibold"
        />
      </label>
      {submitted && error && <p className="mt-1.5 text-sm font-semibold text-accent">{error}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate aria-label="Search buses">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2.6fr)_minmax(0,2fr)_auto]">
        <div className="relative grid gap-4 sm:grid-cols-2">
          <div className="min-w-0 sm:pr-3">
          <PlaceCombobox
            label="From" placeholder="Search a stop" value={from} onChange={setFrom}
            places={origins.data} loading={origins.loading} loadError={origins.error} onRetry={origins.reload}
            error={submitted ? errors.from : undefined}
          />
          </div>
          <button
            type="button" aria-label="Swap from and to" disabled={!from && !to}
            onClick={() => { setFrom(to); setTo(from); }}
            className="raised-sm absolute top-[4.35rem] right-3 z-10 grid size-11 place-items-center rounded-full text-primary sm:top-8 sm:right-auto sm:left-1/2 sm:-translate-x-1/2"
          >
            <ArrowLeftRight className="size-4 rotate-90 sm:rotate-0" aria-hidden="true" />
          </button>
          <div className="min-w-0 sm:pl-3">
            <PlaceCombobox
              label="To" placeholder="Search a stop" value={to} onChange={setTo}
              places={destinations.data} loading={destinations.loading} loadError={destinations.error} onRetry={destinations.reload}
              disabledHint={from ? undefined : "Choose From first"}
              error={submitted ? errors.to : undefined}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
          {dateField("Departure", date, setDate, today, errors.date)}
          {dateField("Return (optional)", returnDate, setReturnDate, date || today, errors.returnDate)}
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary h-13 lg:mt-[1.65rem]">
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Search className="size-5" aria-hidden="true" />}
          Search buses
        </button>
      </div>
      {popular && (
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-semibold text-muted">Popular</span>
          {POPULAR.map(([label, a, b]) => (
            <button key={label} type="button" onClick={() => { setFrom(a); setTo(b); }} className="raised-sm min-h-11 rounded-full px-4 text-sm font-bold">
              {label}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
