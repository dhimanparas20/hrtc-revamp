"use client";

import { useState } from "react";
import { Armchair, CircleUser } from "lucide-react";
import type { Seat, SeatLayout } from "@/lib/hrtc/types";
import { rupees } from "@/lib/filters";
import { useLang } from "./language";

const LEGEND = [
  ["Available", "raised-sm"], ["Selected", "bg-marigold"], ["Booked", "bg-booked"], ["Booked by a woman", "bg-ladies"],
] as const;

const TAKEN: Record<Exclude<Seat["status"], "available">, [string, string]> = {
  booked: ["bg-booked", "Booked"],
  ladies: ["bg-ladies", "Booked by a woman"],
  blocked: ["bg-booked opacity-50", "Not available"],
  conductor: ["bg-booked opacity-50", "Conductor seat"],
};

export function SeatMap({ layout, selected, onToggle }: { layout: SeatLayout; selected: string[]; onToggle: (seat: Seat) => void }) {
  const { t } = useLang();
  const [level, setLevel] = useState(0);
  return (
    <div>
      {layout.levels > 1 && (
        <div className="mb-4 flex gap-2" role="group" aria-label={t("Deck")}>
          {Array.from({ length: layout.levels }, (_, i) => (
            <button key={i} type="button" aria-pressed={level === i} onClick={() => setLevel(i)} className={`min-h-11 flex-1 rounded-xl font-bold ${level === i ? "bg-primary text-on-primary" : "raised-sm"}`}>{t(`Deck ${i + 1}`)}</button>
          ))}
        </div>
      )}
      <div className="raised mx-auto w-fit max-w-full rounded-t-[2.75rem] rounded-b-2xl px-4 pt-4 pb-5">
        <div className="mb-4 flex items-center justify-end gap-1.5 border-b border-line pr-3 pb-3 text-xs font-bold text-muted">
          {t("Driver ")}<CircleUser className="size-6" aria-hidden="true" />
        </div>
        {/* HRTC draws the bus sideways. This turns it so the front is at the top. */}
        <div role="group" aria-label={t("Seat map")} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${layout.rows}, minmax(0, 2.75rem))` }}>
          {layout.seats.filter((s) => s.level === level).map((seat) => {
            const place = { gridColumn: layout.rows - seat.row, gridRow: seat.column + 1 };
            const base = "flex aspect-square w-full min-w-9 items-center justify-center rounded-lg rounded-b-xl text-sm font-extrabold tabular-nums";
            if (seat.status !== "available" || !seat.number) {
              const [style, label] = TAKEN[seat.status === "available" ? "blocked" : seat.status];
              return <div key={seat.key} style={place} role="img" aria-label={t(label)} title={t(label)} className={`${base} ${style}`}><Armchair className="size-4 opacity-45" aria-hidden="true" /></div>;
            }
            const on = selected.includes(seat.number);
            return (
              <button
                key={seat.key} type="button" style={place} aria-pressed={on} onClick={() => onToggle(seat)}
                aria-label={`${t(`Seat ${seat.number}`)}${seat.position ? `, ${t(seat.position)}` : ""}${seat.fare ? `, ${rupees(seat.fare)}` : ""}`}
                className={`${base} ${on ? "bg-marigold text-[#2b1a00] outline-2 outline-ink" : "raised-sm hover:border-primary"}`}
              >
                {seat.number}
              </button>
            );
          })}
        </div>
      </div>
      <ul className="mx-auto mt-5 flex max-w-md flex-wrap justify-center gap-x-4 gap-y-2 text-sm font-semibold">
        {LEGEND.map(([label, style]) => <li key={label} className="flex items-center gap-2"><span className={`size-4 rounded ${style}`} aria-hidden="true" />{t(label)}</li>)}
      </ul>
    </div>
  );
}
