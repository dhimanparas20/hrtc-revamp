import { pairKey } from "./routes";
import type { Trip } from "./trip";

const KEY = "pahadi-recent";
export const MAX_RECENT = 3;

const isPlace = (p: unknown): boolean => typeof p === "object" && p !== null && /^\d{1,20}$/.test((p as { id?: unknown }).id as string) && typeof (p as { name?: unknown }).name === "string";

/** Kept only in this browser. */
export function parseRecent(raw: string | null): Trip[] {
  try {
    const list = JSON.parse(raw ?? "[]") as Trip[];
    if (!Array.isArray(list)) return [];
    const valid = list.filter((t) => isPlace(t?.from) && isPlace(t?.to) && typeof t.date === "string");
    // Lists saved earlier can name a route twice, so the newest of each is kept.
    return valid.filter((t, i) => valid.findIndex((o) => pairKey(o.from, o.to) === pairKey(t.from, t.to)) === i).slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

/** Newest first, one entry for each route. */
export const addRecent = (list: Trip[], trip: Trip): Trip[] =>
  [trip, ...list.filter((t) => pairKey(t.from, t.to) !== pairKey(trip.from, trip.to))].slice(0, MAX_RECENT);

export function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberTrip(trip: Trip): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(addRecent(parseRecent(readRaw()), trip)));
  } catch {
    // Storage can be blocked.
  }
}

export function clearRecent(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was saved.
  }
}
