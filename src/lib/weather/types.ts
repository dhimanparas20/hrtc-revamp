export interface DayWeather {
  code: number;
  min: number;
  max: number;
  feelsMin: number;
  feelsMax: number;
  /** Chance of rain or snow in percent. */
  rain: number | null;
  wind: number;
  sunrise: string;
  sunset: string;
}

export interface HourWeather {
  /** India time, YYYY-MM-DDTHH:00 */
  time: string;
  code: number;
  temp: number;
  feels: number;
  rain: number | null;
  isDay: boolean;
}

export type WeatherReport =
  | { status: "ok"; place: string; day: DayWeather; hours: HourWeather[] }
  /** Forecasts reach 16 days ahead. This date can be checked from `opens`. */
  | { status: "too-early"; opens: string }
  /** The stop has no confirmed location. */
  | { status: "unknown-place" };
