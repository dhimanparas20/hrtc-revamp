"use client";

import { useSyncExternalStore } from "react";

const KEY = "pahadi-clock";
const listeners = new Set<() => void>();
let chosen: boolean | undefined;

function is12(): boolean {
  if (chosen === undefined) {
    try {
      chosen = localStorage.getItem(KEY) !== "24";
    } catch {
      chosen = true;
    }
  }
  return chosen;
}
function subscribe(onChange: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    chosen = e.newValue !== "24";
    onChange();
  };
  listeners.add(onChange);
  addEventListener("storage", other);
  return () => {
    listeners.delete(onChange);
    removeEventListener("storage", other);
  };
}

/** The clock choice: 12-hour until someone picks 24-hour, which is remembered in their browser. Show times with `time` from useLang, which uses it. */
export const useClock = () => ({ hour12: useSyncExternalStore(subscribe, is12, () => true) });

export function setHour12(next: boolean) {
  chosen = next;
  try {
    localStorage.setItem(KEY, next ? "12" : "24");
  } catch {
    // Kept until the page closes.
  }
  listeners.forEach((l) => l());
}
