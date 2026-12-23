import { parseIndiaLocal } from "./dates";

export interface CalendarTrip {
  from: string;
  to: string;
  date: string;
  departure: string;
  durationMinutes: number | null;
  busType: string;
  number: string;
  board: string;
  seats: string[];
}

const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, "");
/** Commas, semicolons, backslashes and new lines have a meaning in calendar files. */
const escape = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
/** Lines longer than 75 bytes must be folded. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = "";
  for (const ch of line) {
    if (new TextEncoder().encode(part + ch).length > 73) { parts.push(part); part = ""; }
    part += ch;
  }
  return [...parts, part].join("\r\n ");
}

/** The journey only. Names and contact details must stay out, because calendars sync elsewhere. */
function details(trip: CalendarTrip) {
  const start = parseIndiaLocal(`${trip.date}T${trip.departure.padStart(5, "0")}`);
  if (start === null) return null;
  return {
    start,
    // HRTC sometimes gives no duration, so the arrival is left out instead of guessed.
    end: trip.durationMinutes === null ? start : start + trip.durationMinutes * 60_000,
    title: `HRTC bus: ${trip.from} to ${trip.to}`,
    text: [`${trip.busType}, service ${trip.number}`, `Seat ${trip.seats.join(", ")}`, "Check your HRTC ticket for the final time and boarding point."].join("\n"),
    place: trip.board,
  };
}

export function icsFile(trip: CalendarTrip, now = Date.now()): string | null {
  const e = details(trip);
  if (!e) return null;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pahadi Bus//EN", "BEGIN:VEVENT",
    `UID:${trip.number.replace(/\W/g, "")}-${stamp(e.start)}@hrtc.me`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`,
    `SUMMARY:${escape(e.title)}`, `LOCATION:${escape(e.place)}`, `DESCRIPTION:${escape(e.text)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT2H", `DESCRIPTION:${escape(e.title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}

export function googleCalendarUrl(trip: CalendarTrip): string | null {
  const e = details(trip);
  return e && `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${stamp(e.start)}/${stamp(e.end)}`, details: e.text, location: e.place })}`;
}
