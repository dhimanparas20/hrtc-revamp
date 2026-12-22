import type { BusKind, BusService } from "./hrtc/types";

export type TimeSlot = "early" | "morning" | "afternoon" | "night";
export type Sort = "departure" | "fare" | "duration" | "seats";

export interface Filters {
  kinds: BusKind[];
  times: TimeSlot[];
  sort: Sort;
}

export const EMPTY_FILTERS: Filters = { kinds: [], times: [], sort: "departure" };

export const KINDS: [BusKind, string][] = [
  ["ac", "AC seater"], ["non-ac", "Non AC"], ["sleeper", "AC sleeper"], ["electric", "Electric"], ["other", "Other"],
];
export const TIMES: [TimeSlot, string][] = [
  ["early", "Before 6 am"], ["morning", "6 am to 12"], ["afternoon", "12 to 6 pm"], ["night", "After 6 pm"],
];
export const SORTS: [Sort, string][] = [
  ["departure", "Earliest"], ["fare", "Lowest fare"], ["duration", "Fastest"], ["seats", "Most seats"],
];

const minutes = (time: string) => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
};

const slot = (time: string): TimeSlot => {
  const hour = minutes(time) / 60;
  return hour < 6 ? "early" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "night";
};

export function filterServices(services: BusService[], { kinds, times, sort }: Filters): BusService[] {
  const byDeparture = (a: BusService, b: BusService) => minutes(a.departure) - minutes(b.departure);
  const compare: Record<Sort, (a: BusService, b: BusService) => number> = {
    departure: byDeparture,
    fare: (a, b) => a.fare - b.fare,
    duration: (a, b) => (a.durationMinutes ?? Infinity) - (b.durationMinutes ?? Infinity) || 0,
    seats: (a, b) => b.seats - a.seats,
  };
  return services
    .filter((s) => (!kinds.length || kinds.includes(s.kind)) && (!times.length || times.includes(slot(s.departure))))
    .sort((a, b) => compare[sort](a, b) || byDeparture(a, b));
}

export function formatDuration(total: number | null): string {
  if (total === null) return "";
  const h = Math.floor(total / 60), m = total % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ");
}

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
