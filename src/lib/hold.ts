import type { SeatLayout } from "./hrtc/types";

/** HRTC does not publish this. Unpaid seats have come back after 15 to 20 minutes. */
export const HOLD_MS = 20 * 60_000;
/** Time for a booking just sent to show on HRTC's seat map. Checking sooner could show the seat as free. */
export const SETTLE_MS = 30_000;

const KEY = "pahadi-hold";

/** Seats sent to HRTC from this browser. Never add passenger or contact details. */
export interface Hold {
  bus: string;
  seats: string[];
  at: number;
}

export function parseHold(raw: string | null, bus: string, now: number): Hold | null {
  try {
    const hold = JSON.parse(raw ?? "") as Hold;
    const valid = hold.bus === bus && Array.isArray(hold.seats) && hold.seats.every((s) => typeof s === "string")
      && hold.at <= now && now - hold.at < HOLD_MS;
    return valid ? hold : null;
  } catch {
    return null;
  }
}

export function readHold(bus: string): Hold | null {
  try {
    return parseHold(localStorage.getItem(KEY), bus, Date.now());
  } catch {
    return null;
  }
}

export function saveHold(bus: string, seats: string[]): Hold {
  const hold = { bus, seats, at: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(hold));
  } catch {
    // Storage can be off. The timer still works until the sheet closes.
  }
  return hold;
}

/** Whether HRTC's live seat map shows every one of these seats as free. */
export const seatsFree = (layout: SeatLayout, seats: string[]) =>
  seats.every((number) => layout.seats.some((s) => s.number === number && s.status === "available"));

export function countdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
