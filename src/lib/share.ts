import type { BusService, Place } from "./hrtc/types";
import { searchHref } from "./trip";

interface Share {
  service: Pick<BusService, "departure" | "arrival" | "busType" | "fare">;
  from: Place;
  to: Place;
  date: string;
  origin: string;
  /** Words and times in the visitor's language. */
  t: (text: string) => string;
  time: (text: string) => string;
  day: string;
}

/** Opens WhatsApp with a message about one bus. The visitor picks who gets it. */
export function whatsappUrl({ service: s, from, to, date, origin, t, time, day }: Share): string {
  const link = `${origin}${searchHref({ from, to, date, returnDate: null })}&utm_source=whatsapp`;
  const text = [`🚌 *${t(from.name)} → ${t(to.name)}*`, `${t(day)}, ${time(s.departure)} - ${time(s.arrival)}`, `${t(s.busType)}, ₹${s.fare}`, link].join("\n");
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
