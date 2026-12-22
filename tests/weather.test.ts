import { describe as group, expect, it } from "vitest";
import { toReport } from "@/lib/weather/client";
import { arrivalHour, describe } from "@/lib/weather/describe";
import stops from "@/lib/weather/stops.json";

const hour = (time: string, temp: number) => ({ time, temp, feels: temp, code: 0, rain: 0, isDay: true });
const bus = (departure: string, arrival: string, durationMinutes: number | null, arrivalDay?: number) =>
  ({ departure, arrival, durationMinutes, booking: arrivalDay === undefined ? null : { routeId: "1", categoryId: "1", arrivalDay } });

group("arrival weather", () => {
  const hours = [hour("2026-12-25T08:00", 1), hour("2026-12-25T09:00", 2), hour("2026-12-26T00:00", 3), hour("2026-12-26T05:00", 4)];
  const temp = (b: ReturnType<typeof bus>) => arrivalHour(b, "2026-12-25", hours)?.temp;
  it("uses the nearest hour", () => {
    expect(temp(bus("06:00", "08:20", 140, 0))).toBe(1);
    expect(temp(bus("06:00", "08:40", 160, 0))).toBe(2);
  });
  it("handles overnight buses and rounding past midnight", () => {
    expect(temp(bus("21:00", "05:00", 480, 1))).toBe(4);
    expect(temp(bus("20:00", "23:45", 225, 0))).toBe(3);
  });
  it("works out the day from the duration for counter-only buses", () => {
    expect(temp(bus("21:00", "05:00", 480))).toBe(4);
  });
  it("says nothing when the time is unknown or beyond the forecast", () => {
    expect(temp(bus("21:00", "05:00", null))).toBeUndefined();
    expect(temp(bus("21:00", "", 480, 1))).toBeUndefined();
    expect(temp(bus("21:00", "05:00", 480, 2))).toBeUndefined();
  });
});

group("forecast", () => {
  const json = {
    daily: {
      weather_code: [71], temperature_2m_min: [-0.3], temperature_2m_max: [7.6], apparent_temperature_min: [-4.2], apparent_temperature_max: [5.1],
      precipitation_probability_max: [null], wind_speed_10m_max: [9.4], sunrise: ["2026-12-25T07:16"], sunset: ["2026-12-25T17:26"],
    },
    hourly: { time: ["2026-12-25T00:00"], weather_code: [0], temperature_2m: [1.2], apparent_temperature: [-2.5], precipitation_probability: [10], is_day: [0] },
  };
  it("reads a reply", () => {
    expect(toReport(json, "Solan")).toEqual({
      status: "ok", place: "Solan",
      day: { code: 71, min: 0, max: 8, feelsMin: -4, feelsMax: 5, rain: null, wind: 9, sunrise: "07:16", sunset: "17:26" },
      hours: [{ time: "2026-12-25T00:00", code: 0, temp: 1, feels: -2, rain: 10, isDay: false }],
    });
  });
  it("rejects an incomplete reply", () => {
    expect(() => toReport({ daily: {} }, "Solan")).toThrow();
    expect(() => toReport({ ...json, daily: { ...json.daily, weather_code: [] } }, "Solan")).toThrow();
  });
  it("shows a moon on clear nights", () => expect(describe(0, false).emoji).toBe("🌙"));
});

it("places every listed stop in or near north India", () => {
  for (const [lat, lon, name] of Object.values(stops) as [number, number, string][]) {
    expect(lat > 23 && lat < 36 && lon > 69 && lon < 85, name).toBe(true);
  }
});
