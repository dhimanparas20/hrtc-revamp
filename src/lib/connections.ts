import { addDays } from "./dates";
import type { BusService, Place } from "./hrtc/types";
import { townKey } from "./routes";

/** Places where many HRTC routes meet, with the stop used on both buses. */
export const HUBS: Place[] = [
  { id: "1497338854193", name: "SHIMLA ISBT TUTIKANDI" },
  { id: "1497339831150", name: "MANDI" },
  { id: "1497953751052", name: "CHANDIGARH 43" },
  { id: "1497339752510", name: "KULLU" },
  { id: "1497344070950", name: "HAMIRPUR" },
  { id: "1497339927971", name: "UNA" },
];

/** Buses run late in the hills, so a shorter change is not offered. */
export const MIN_WAIT = 60;
const MAX_WAIT = 6 * 60;
const MAX_TOTAL = 24 * 60;

export type Leg = Pick<BusService, "serviceId" | "departure" | "arrival" | "busType" | "fare"> & { minutes: number };
export interface Connection { hub: Place; first: Leg; second: Leg; waitMinutes: number; totalMinutes: number }
export interface OpenDay { date: string; buses: number }

const clock = (time: string): number | null => {
  const m = time.match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const leg = (s: BusService): Leg => ({ serviceId: s.serviceId, departure: s.departure, arrival: s.arrival, busType: s.busType, fare: s.fare, minutes: s.durationMinutes! });

export const hubsFor = (from: Place, to: Place) =>
  HUBS.filter((h) => h.id !== from.id && h.id !== to.id && townKey(h) !== townKey(from) && townKey(h) !== townKey(to));

/**
 * The quickest pair of buses that both leave on the same date. `after` is minutes past midnight, for
 * a search made today. A bus with an unknown duration is skipped, because its arrival would be a guess.
 */
export function connect(hub: Place, first: BusService[], second: BusService[], after = 0): Connection | null {
  let best: Connection | null = null;
  for (const a of first) {
    const start = clock(a.departure);
    if (!a.booking || a.durationMinutes === null || start === null || start < after) continue;
    for (const b of second) {
      const change = clock(b.departure);
      if (!b.booking || b.durationMinutes === null || change === null) continue;
      const wait = change - (start + a.durationMinutes);
      const total = change + b.durationMinutes - start;
      if (wait < MIN_WAIT || wait > MAX_WAIT || total > MAX_TOTAL) continue;
      if (!best || total < best.totalMinutes) best = { hub, first: leg(a), second: leg(b), waitMinutes: wait, totalMinutes: total };
    }
  }
  return best;
}

/** The days after `date` first, then the ones before it. */
export function nearbyDays(date: string, today: string, last: string): string[] {
  const days = [1, 2, 3, 4, 5, 6, 7, -1, -2].map((n) => addDays(date, n));
  return days.filter((d) => d >= today && d <= last);
}

/** Runs a few at a time, so one visitor never sends HRTC a burst of requests. */
export async function inTurns<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i]!);
    }
  }));
  return out;
}
