"use client";

import { useState } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import {
  countFilters, EMPTY_FILTERS, GROUPS, KINDS, rupees, SORTS, TIMES,
  type Filters, type GroupBy, type Order, type Sort,
} from "@/lib/filters";
import type { BusService } from "@/lib/hrtc/types";
import { useLang } from "./language";

const chip = (on: boolean) =>
  `min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${on ? "bg-primary text-on-primary border border-transparent" : "raised-sm"}`;
const SEATS = [[0, "Any"], [1, "1 or more"], [2, "2 or more"], [4, "4 or more"], [6, "6 or more"]] as const;

interface Props {
  services: BusService[];
  filters: Filters;
  order: Order;
  shown: number;
  onFilters: (next: Filters) => void;
  onOrder: (next: Order) => void;
  onRefresh: () => void;
}

export function ResultFilters({ services, filters: f, order, shown, onFilters, onOrder, onRefresh }: Props) {
  const { t, time } = useLang();
  const [open, setOpen] = useState(false);
  const active = countFilters(f);
  const set = (patch: Partial<Filters>) => onFilters({ ...f, ...patch });
  const names = (pick: (s: BusService) => string) => {
    const counts = new Map<string, number>();
    for (const s of services) if (pick(s)) counts.set(pick(s), (counts.get(pick(s)) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  };
  const kinds = KINDS.filter(([k]) => services.some((s) => s.kind === k));
  const types = names((s) => s.busType);
  const depots = names((s) => s.depot);
  const fares = services.map((s) => s.fare).filter((n) => n > 0);
  const low = Math.min(...fares), high = Math.max(...fares);
  const step = high - low > 500 ? 50 : 10;
  const [, ascending, descending] = SORTS[order.sort];

  const chips = <K extends "kinds" | "types" | "depots" | "times" | "arrivals">(key: K, options: (readonly [string, string])[]) =>
    options.map(([value, label]) => {
      const list = f[key] as string[];
      const on = list.includes(value);
      return <button key={value} type="button" aria-pressed={on} onClick={() => set({ [key]: on ? list.filter((v) => v !== value) : [...list, value] })} className={chip(on)}>{time(label)}</button>;
    });
  const slots = TIMES.map(([value, label]) => [value, label] as const);
  const select = "raised-sm h-11 min-w-0 flex-[1_1_40%] rounded-xl px-3 text-base sm:flex-none";

  return (
    <div className="mb-5">
      <div className="flex gap-2.5">
        <label className="pressed flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3.5 focus-within:outline-3 focus-within:outline-primary">
          <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="sr-only">{t("Search these buses")}</span>
          <input type="search" value={f.text} onChange={(e) => set({ text: e.target.value })} maxLength={60} placeholder={t("Service, depot or via")} className="h-full w-full min-w-0 bg-transparent text-base font-semibold outline-none" />
        </label>
        <button type="button" aria-expanded={open} aria-controls="all-filters" onClick={() => setOpen((v) => !v)} className={`btn h-12 shrink-0 ${open ? "pressed text-primary" : "raised-sm"}`}>
          <SlidersHorizontal className="size-4" aria-hidden="true" /> {t("Filters")}{active > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-on-primary">{active}<span className="sr-only"> {t("on")}</span></span>}
        </button>
      </div>

      {open && (
        <div id="all-filters" className="glass mt-3 grid gap-5 rounded-2xl p-4 sm:p-5 lg:grid-cols-2">
          {kinds.length > 1 && <Choices label="Comfort">{chips("kinds", kinds)}</Choices>}
          {types.length > 1 && <Choices label="Bus type">{chips("types", types.map(([n, c]) => [n, `${t(n)} (${c})`]))}</Choices>}
          <Choices label="Departure">{chips("times", slots)}</Choices>
          <Choices label="Arrival">{chips("arrivals", slots)}</Choices>
          {depots.length > 1 && <div className="lg:col-span-2"><Choices label="Depot">{chips("depots", depots.map(([n, c]) => [n, `${t(n)} (${c})`]))}</Choices></div>}
          {high > low && (
            <label className="block text-sm font-bold">{t(`Highest fare: ${f.maxFare === null ? "any" : rupees(f.maxFare)}`)}
              <input type="range" min={Math.ceil(low / step) * step} max={Math.ceil(high / step) * step} step={step} value={f.maxFare ?? Math.ceil(high / step) * step}
                aria-valuetext={f.maxFare === null ? t("Any fare") : rupees(f.maxFare)}
                onChange={(e) => { const n = Number(e.target.value); set({ maxFare: n >= high ? null : n }); }} className="mt-1 block h-11 w-full accent-primary" />
            </label>
          )}
          <label className="block text-sm font-bold">{t("Seats left")}
            <select value={f.minSeats} onChange={(e) => set({ minSeats: Number(e.target.value) })} className="pressed mt-1.5 block h-11 w-full rounded-xl px-3 text-base">{SEATS.map(([n, l]) => <option key={n} value={n} className="bg-surface">{t(l)}</option>)}</select>
          </label>
          {services.some((s) => !s.booking) && <label className="flex min-h-11 items-center gap-3 text-sm font-bold"><input type="checkbox" checked={f.bookable} onChange={(e) => set({ bookable: e.target.checked })} className="size-5 accent-primary" /> {t("Only buses sold online")}</label>}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-3 font-bold"><span aria-live="polite">{t(`${shown === services.length ? shown : `${shown} of ${services.length}`} ${services.length === 1 ? "bus" : "buses"}`)}</span>
          {active > 0 && <button type="button" onClick={() => onFilters(EMPTY_FILTERS)} className="inline-flex min-h-11 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"><X className="size-4" aria-hidden="true" /> {t("Clear filters")}</button>}
        </p>
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <select aria-label={t("Group by")} value={order.group} onChange={(e) => onOrder({ ...order, group: e.target.value as GroupBy })} className={select}>
            {Object.entries(GROUPS).map(([id, l]) => <option key={id} value={id} className="bg-surface">{t(id === "none" ? l : `By ${l.toLowerCase()}`)}</option>)}
          </select>
          <select aria-label={t("Sort by")} value={order.sort} onChange={(e) => { const sort = e.target.value as Sort; onOrder({ ...order, sort, descending: sort === "seats" }); }} className={select}>
            {Object.entries(SORTS).map(([id, [l]]) => <option key={id} value={id} className="bg-surface">{t(l)}</option>)}
          </select>
          <button type="button" onClick={() => onOrder({ ...order, descending: !order.descending })} aria-label={t(`${order.descending ? descending : ascending}. Reverse the order`)} className="btn raised-sm flex-1 px-3 text-sm sm:flex-none">
            {order.descending ? <ArrowDownWideNarrow className="size-4" aria-hidden="true" /> : <ArrowUpNarrowWide className="size-4" aria-hidden="true" />} {t(order.descending ? descending : ascending)}
          </button>
          <button type="button" onClick={onRefresh} aria-label={t("Refresh seats and fares")} className="raised-sm grid size-11 place-items-center rounded-xl"><RefreshCw className="size-4" /></button>
        </div>
      </div>
    </div>
  );
}

function Choices({ label, children }: { label: string; children: React.ReactNode }) {
  const { t } = useLang();
  return <div role="group" aria-label={t(label)}><p className="mb-2 text-sm font-bold">{t(label)}</p><div className="flex flex-wrap gap-2.5">{children}</div></div>;
}
