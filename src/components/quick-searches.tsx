"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { History, TrendingUp, X } from "lucide-react";
import { formatDate, isBookableDate } from "@/lib/dates";
import type { Place } from "@/lib/hrtc/types";
import { clearRecent, parseRecent, readRaw } from "@/lib/recent";
import { townName } from "@/lib/routes";
import { searchHref, type Trip } from "@/lib/trip";
import { useLang } from "./language";

export interface PopularList { today: boolean; routes: { from: Place; to: Place; label: string }[] }

const chip = "raised-sm min-h-11 rounded-full px-4 py-1.5 text-left text-sm font-bold";
const subscribe = (onChange: () => void) => {
  addEventListener("storage", onChange);
  return () => removeEventListener("storage", onChange);
};

export function QuickSearches({ today, popular, onPick }: { today: string; popular: PopularList; onPick: (from: Place, to: Place) => void }) {
  const { t } = useLang();
  const router = useRouter();
  const [cleared, setCleared] = useState(false);
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const recent = cleared ? [] : parseRecent(raw);

  // A trip whose date has passed opens for today instead.
  const open = (trip: Trip) => {
    const date = isBookableDate(trip.date, today) ? trip.date : today;
    const returnDate = trip.returnDate && isBookableDate(trip.returnDate, today) && trip.returnDate >= date ? trip.returnDate : null;
    router.push(searchHref({ ...trip, date, returnDate }));
  };

  return (
    <div className="mt-5 grid gap-4">
      {recent.length > 0 && (
        <div role="group" aria-label={t("Recent searches")} className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted"><History className="size-4" aria-hidden="true" /> {t("Recent")}</span>
          {recent.map((r) => (
            <button key={`${r.from.id}-${r.to.id}`} type="button" onClick={() => open(r)} className={chip}>
              {t(`${townName(r.from)} to ${townName(r.to)}`)}{isBookableDate(r.date, today) && <span className="font-medium text-muted"> {t(formatDate(r.date))}</span>}
            </button>
          ))}
          <button type="button" aria-label={t("Clear recent searches")} title={t("Clear recent searches")} onClick={() => { clearRecent(); setCleared(true); }} className="grid size-11 place-items-center rounded-full text-muted hover:text-ink"><X className="size-4" aria-hidden="true" /></button>
        </div>
      )}
      <div role="group" aria-label={popular.today ? t("Popular today") : t("Popular")} className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted"><TrendingUp className="size-4" aria-hidden="true" /> {popular.today ? t("Popular today") : t("Popular")}</span>
        {popular.routes.map((r) => <button key={`${r.from.id}-${r.to.id}`} type="button" onClick={() => onPick(r.from, r.to)} className={chip}>{t(r.label)}</button>)}
      </div>
    </div>
  );
}
