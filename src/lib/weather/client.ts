import "server-only";
import { z } from "zod";
import { cached, type CachePolicy } from "../cache";
import { addDays, todayInIndia } from "../dates";
import stops from "./stops.json";
import type { WeatherReport } from "./types";

const FORECAST_DAYS = 16;
const HOUR = 3_600_000;
const POLICY: CachePolicy = { freshMs: HOUR, staleMs: 3 * HOUR };
const LOCATIONS = stops as unknown as Record<string, [latitude: number, longitude: number, name: string]>;

export class WeatherError extends Error {
  constructor(options?: ErrorOptions) {
    super("Weather could not be loaded.", options);
    this.name = "WeatherError";
  }
}

const numbers = z.array(z.number());
const chances = z.array(z.number().nullable());
const forecast = z.object({
  daily: z.object({
    weather_code: numbers, temperature_2m_min: numbers, temperature_2m_max: numbers,
    apparent_temperature_min: numbers, apparent_temperature_max: numbers,
    precipitation_probability_max: chances, wind_speed_10m_max: numbers,
    sunrise: z.array(z.string()), sunset: z.array(z.string()),
  }),
  hourly: z.object({
    time: z.array(z.string()), weather_code: numbers, temperature_2m: numbers,
    apparent_temperature: numbers, precipitation_probability: chances, is_day: numbers,
  }),
});

/** Turns an Open-Meteo reply into a report. Throws if anything is missing. */
export function toReport(json: unknown, place: string): WeatherReport {
  const { daily: d, hourly: h } = forecast.parse(json);
  const first = <T>(list: T[]): T => {
    if (!list.length) throw new Error("Forecast is empty");
    return list[0]!;
  };
  const round = (n: number) => Math.round(n) || 0; // Avoids -0
  return {
    status: "ok",
    place,
    day: {
      code: first(d.weather_code),
      min: round(first(d.temperature_2m_min)), max: round(first(d.temperature_2m_max)),
      feelsMin: round(first(d.apparent_temperature_min)), feelsMax: round(first(d.apparent_temperature_max)),
      rain: first(d.precipitation_probability_max), wind: round(first(d.wind_speed_10m_max)),
      sunrise: first(d.sunrise).slice(11), sunset: first(d.sunset).slice(11),
    },
    hours: h.time.map((time, i) => ({
      time, code: h.weather_code[i]!, temp: round(h.temperature_2m[i]!), feels: round(h.apparent_temperature[i]!),
      rain: h.precipitation_probability[i] ?? null, isDay: h.is_day[i] === 1,
    })),
  };
}

export async function getWeather(stopId: string, date: string): Promise<WeatherReport> {
  const location = Object.hasOwn(LOCATIONS, stopId) ? LOCATIONS[stopId] : undefined;
  if (!location) return { status: "unknown-place" };
  const last = addDays(todayInIndia(), FORECAST_DAYS - 1);
  if (date > last) return { status: "too-early", opens: addDays(date, 1 - FORECAST_DAYS) };

  const [latitude, longitude, place] = location;
  // Two extra days cover buses that arrive after midnight.
  const end = [addDays(date, 2), last].sort()[0]!;
  return cached(`weather:${latitude}:${longitude}:${date}`, POLICY, async () => {
    const params = new URLSearchParams({
      latitude: String(latitude), longitude: String(longitude), timezone: "Asia/Kolkata", start_date: date, end_date: end,
      daily: "weather_code,temperature_2m_min,temperature_2m_max,apparent_temperature_min,apparent_temperature_max,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset",
      hourly: "weather_code,temperature_2m,apparent_temperature,precipitation_probability,is_day",
    });
    try {
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { cache: "no-store", signal: AbortSignal.timeout(6_000) });
      if (!res.ok) throw new Error(`Open-Meteo responded with status ${res.status}`);
      return toReport(await res.json(), place);
    } catch (cause) {
      throw new WeatherError({ cause });
    }
  });
}
