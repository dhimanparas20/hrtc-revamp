"use client";

import { useSyncExternalStore } from "react";
import { formatMoment, toHour12 } from "@/lib/dates";

const KEY = "pahadi-clock";
const listeners = new Set<() => void>();
let chosen: boolean | undefined;

function is12(): boolean {
  if (chosen === undefined) {
    try {
      chosen = localStorage.getItem(KEY) === "12";
    } catch {
      chosen = false;
    }
  }
  return chosen;
}
function subscribe(onChange: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    chosen = e.newValue === "12";
    onChange();
  };
  listeners.add(onChange);
  addEventListener("storage", other);
  return () => {
    listeners.delete(onChange);
    removeEventListener("storage", other);
  };
}

/** Every time on the site goes through this, so one switch changes them all. */
export function useClock() {
  const hour12 = useSyncExternalStore(subscribe, is12, () => false);
  return { hour12, time: (text: string) => (hour12 ? toHour12(text) : text) };
}

export function ClockToggle() {
  const { hour12 } = useClock();
  return (
    <button type="button" aria-label={hour12 ? "Use 24-hour times" : "Use 12-hour times"} title={hour12 ? "Use 24-hour times" : "Use 12-hour times"}
      onClick={() => {
        chosen = !hour12;
        try {
          localStorage.setItem(KEY, chosen ? "12" : "24");
        } catch {
          // Kept until the page closes.
        }
        listeners.forEach((l) => l());
      }}
      className="raised-sm grid size-11 shrink-0 place-items-center rounded-xl text-xs font-extrabold tabular-nums">
      {hour12 ? "12h" : "24h"}
    </button>
  );
}

/** A large time with a small AM or PM. */
export function BigTime({ value }: { value: string }) {
  const [digits, half] = useClock().time(value).split(" ");
  return <>{digits}{half && <span className="ml-1 text-xs">{half}</span>}</>;
}

/** Text from the server that may hold times. */
export function TimeText({ children }: { children: string }) {
  return <>{useClock().time(children)}</>;
}

export function Moment({ t }: { t: number }) {
  return <time dateTime={new Date(t).toISOString()} className="whitespace-nowrap">{useClock().time(formatMoment(t))}</time>;
}
