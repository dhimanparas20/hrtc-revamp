import { addDays } from "../dates";
import type { BusService } from "../hrtc/types";
import type { HourWeather } from "./types";

/** WMO weather codes, as used by Open-Meteo: [emoji, night emoji, text]. */
const CODES: Record<number, [string, string, string]> = {
  0: ["☀️", "🌙", "Clear"], 1: ["🌤️", "🌙", "Mostly clear"], 2: ["⛅", "☁️", "Partly cloudy"], 3: ["☁️", "☁️", "Cloudy"],
  45: ["🌫️", "🌫️", "Fog"], 48: ["🌫️", "🌫️", "Freezing fog"],
  51: ["🌦️", "🌧️", "Light drizzle"], 53: ["🌦️", "🌧️", "Drizzle"], 55: ["🌧️", "🌧️", "Heavy drizzle"],
  56: ["🌧️", "🌧️", "Freezing drizzle"], 57: ["🌧️", "🌧️", "Freezing drizzle"],
  61: ["🌦️", "🌧️", "Light rain"], 63: ["🌧️", "🌧️", "Rain"], 65: ["🌧️", "🌧️", "Heavy rain"],
  66: ["🌧️", "🌧️", "Freezing rain"], 67: ["🌧️", "🌧️", "Freezing rain"],
  71: ["🌨️", "🌨️", "Light snow"], 73: ["❄️", "❄️", "Snow"], 75: ["❄️", "❄️", "Heavy snow"], 77: ["🌨️", "🌨️", "Snow grains"],
  80: ["🌦️", "🌧️", "Light showers"], 81: ["🌧️", "🌧️", "Showers"], 82: ["⛈️", "⛈️", "Violent showers"],
  85: ["🌨️", "🌨️", "Snow showers"], 86: ["❄️", "❄️", "Heavy snow showers"],
  95: ["⛈️", "⛈️", "Thunderstorm"], 96: ["⛈️", "⛈️", "Thunderstorm with hail"], 99: ["⛈️", "⛈️", "Thunderstorm with hail"],
};

export function describe(code: number, isDay = true): { emoji: string; text: string } {
  const [day, night, text] = CODES[code] ?? ["🌡️", "🌡️", "Mixed weather"];
  return { emoji: isDay ? day : night, text };
}

const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h! * 60 + m!;
};

/** The forecast hour nearest to when a bus arrives, or null if its arrival day is not known. */
export function arrivalHour(bus: Pick<BusService, "departure" | "arrival" | "durationMinutes" | "booking">, date: string, hours: HourWeather[]): HourWeather | null {
  if (!/^\d{1,2}:\d{2}$/.test(bus.arrival)) return null;
  const day = bus.booking?.arrivalDay
    ?? (bus.durationMinutes === null ? null : Math.floor((minutes(bus.departure) + bus.durationMinutes) / 1440));
  if (day === null) return null;
  const hour = Math.round((day * 1440 + minutes(bus.arrival)) / 60);
  const time = `${addDays(date, Math.floor(hour / 24))}T${String(hour % 24).padStart(2, "0")}:00`;
  return hours.find((h) => h.time === time) ?? null;
}
