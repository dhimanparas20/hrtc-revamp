export const BOOKING_WINDOW_DAYS = 60;

/** Today's calendar date in India as YYYY-MM-DD, wherever the code runs. */
export function todayInIndia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isBookableDate(iso: string, today = todayInIndia()): boolean {
  return isIsoDate(iso) && iso >= today && iso <= addDays(today, BOOKING_WINDOW_DAYS);
}

export function toHrtcDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function formatDate(iso: string, style: "short" | "long" = "short"): string {
  if (!isIsoDate(iso)) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(style === "long" ? { year: "numeric" } : {}),
  }).format(new Date(`${iso}T00:00:00Z`));
}

const IST_MS = 5.5 * 3_600_000;

/** A moment as India time, in the format of a datetime-local input. */
export const indiaLocal = (t: number): string => new Date(t + IST_MS).toISOString().slice(0, 16);

export function parseIndiaLocal(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const t = Date.parse(`${value}:00+05:30`);
  return Number.isNaN(t) ? null : t;
}

export function formatMoment(t: number): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t);
}

/** Rewrites every 24-hour time in a text, including HRTC's "04:50 HRS". Display only: HRTC expects the original. */
export function toHour12(text: string, hindi = false): string {
  return text.replace(/(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])(?:\s*(?:hrs|hours)\b\.?)?/gi, (_, h: string, m: string) => {
    const hour = Number(h);
    const half = hindi ? (hour < 4 ? "रात" : hour < 12 ? "सुबह" : hour < 16 ? "दोपहर" : hour < 20 ? "शाम" : "रात") : hour < 12 ? "AM" : "PM";
    return `${hour % 12 || 12}:${m} ${half}`;
  });
}

/**
 * Where a bus should be at `now` (India time, "2026-12-23T10:30") by HRTC's timetable. HRTC gives
 * no live position, so this is never proof that a bus really left.
 */
export function tripStage(date: string, departure: string, durationMinutes: number | null, now: string): "waiting" | "left" | "finished" {
  const clock = parseIndiaLocal(now);
  const start = parseIndiaLocal(`${date}T${departure.padStart(5, "0")}`);
  if (clock === null || start === null || clock <= start) return "waiting";
  return durationMinutes !== null && clock >= start + durationMinutes * 60_000 ? "finished" : "left";
}
