import { isBookableDate } from "./dates";
import type { Place } from "./hrtc/types";

export interface Trip {
  from: Place;
  to: Place;
  date: string;
  returnDate: string | null;
}

export function searchHref({ from, to, date, returnDate }: Trip): string {
  const params = new URLSearchParams({
    from: from.id, fromName: from.name, to: to.id, toName: to.name, date,
  });
  if (returnDate) params.set("return", returnDate);
  return `/search?${params}`;
}

type Params = Record<string, string | string[] | undefined>;

export function parseTrip(params: Params, today: string): Trip | null {
  const get = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const place = (key: string): Place | null => {
    const id = get(key);
    const name = get(`${key}Name`).slice(0, 80);
    return /^\d{1,20}$/.test(id) && name ? { id, name } : null;
  };
  const from = place("from");
  const to = place("to");
  const date = get("date");
  if (!from || !to || from.id === to.id || !isBookableDate(date, today)) return null;
  const back = get("return");
  return { from, to, date, returnDate: isBookableDate(back, today) && back >= date ? back : null };
}
