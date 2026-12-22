import type { BusKind, BusService } from "./hrtc/types";

export type TimeSlot = "early" | "morning" | "afternoon" | "night";
export type Sort = "departure" | "arrival" | "duration" | "fare" | "seats";
export type GroupBy = "none" | "type" | "depot" | "departure" | "arrival";

export interface Filters {
  /** Service number, bus type, depot or a stop on the way. */
  text: string;
  kinds: BusKind[];
  types: string[];
  depots: string[];
  times: TimeSlot[];
  arrivals: TimeSlot[];
  maxFare: number | null;
  minSeats: number;
  bookable: boolean;
}

export const EMPTY_FILTERS: Filters = { text: "", kinds: [], types: [], depots: [], times: [], arrivals: [], maxFare: null, minSeats: 0, bookable: false };

export interface Order { sort: Sort; descending: boolean; group: GroupBy }
export const DEFAULT_ORDER: Order = { sort: "departure", descending: false, group: "none" };

export const KINDS: [BusKind, string][] = [
  ["ac", "AC seater"], ["non-ac", "Non AC"], ["sleeper", "AC sleeper"], ["electric", "Electric"], ["other", "Other"],
];
export const TIMES: [TimeSlot, string][] = [
  ["early", "Before 06:00"], ["morning", "06:00 to 12:00"], ["afternoon", "12:00 to 18:00"], ["night", "After 18:00"],
];
/** Label, then what ascending and descending mean for it. */
export const SORTS: Record<Sort, [label: string, ascending: string, descending: string]> = {
  departure: ["Departure", "Earliest first", "Latest first"],
  arrival: ["Arrival", "Earliest first", "Latest first"],
  duration: ["Journey time", "Shortest first", "Longest first"],
  fare: ["Fare", "Lowest first", "Highest first"],
  seats: ["Seats left", "Fewest first", "Most first"],
};
export const GROUPS: Record<GroupBy, string> = {
  none: "No groups", type: "Bus type", depot: "Depot", departure: "Departure time", arrival: "Arrival time",
};

const minutes = (time: string) => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
};

const slot = (time: string): TimeSlot => {
  const hour = minutes(time) / 60;
  return hour < 6 ? "early" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "night";
};

/** Minutes after the travel day starts, so an overnight bus arrives after a same-day one. */
function arrivesAt(s: BusService): number | null {
  if (s.booking) return s.booking.arrivalDay * 1440 + minutes(s.arrival);
  return s.durationMinutes === null ? null : minutes(s.departure) + s.durationMinutes;
}

const SORT_VALUE: Record<Sort, (s: BusService) => number | null> = {
  departure: (s) => minutes(s.departure),
  arrival: arrivesAt,
  duration: (s) => s.durationMinutes,
  fare: (s) => s.fare,
  seats: (s) => s.seats,
};

const has = <T>(chosen: T[], value: T) => !chosen.length || chosen.includes(value);

export function filterServices(services: BusService[], f: Filters, { sort, descending }: Pick<Order, "sort" | "descending"> = DEFAULT_ORDER): BusService[] {
  const words = f.text.toLowerCase().split(/\s+/).filter(Boolean);
  const value = SORT_VALUE[sort];
  return services
    .filter((s) => {
      const text = `${s.number} ${s.busType} ${s.depot} ${s.via} ${s.origin} ${s.destination}`.toLowerCase();
      return words.every((w) => text.includes(w))
        && has(f.kinds, s.kind) && has(f.types, s.busType) && has(f.depots, s.depot)
        && has(f.times, slot(s.departure)) && has(f.arrivals, slot(s.arrival))
        && (f.maxFare === null || s.fare <= f.maxFare) && s.seats >= f.minSeats && (!f.bookable || s.booking !== null);
    })
    .sort((a, b) => {
      const x = value(a), y = value(b);
      // An unknown value goes last in both directions.
      if (x === null || y === null) return Number(x === null) - Number(y === null);
      return (descending ? y - x : x - y) || minutes(a.departure) - minutes(b.departure);
    });
}

/** Splits an already sorted list. Groups with a time run in day order, the rest by name. */
export function groupServices(services: BusService[], by: GroupBy): { label: string; services: BusService[] }[] {
  if (by === "none") return [{ label: "", services }];
  const label = (s: BusService) => {
    if (by === "type") return s.busType || "Type not given";
    if (by === "depot") return s.depot ? `${s.depot} depot` : "Depot not given";
    const at = slot(by === "departure" ? s.departure : s.arrival);
    return `${by === "departure" ? "Departs" : "Arrives"} ${TIMES.find(([id]) => id === at)![1].toLowerCase()}`;
  };
  const groups = new Map<string, BusService[]>();
  if (by === "type" || by === "depot") [...new Set(services.map(label))].sort().forEach((l) => groups.set(l, []));
  else TIMES.forEach(([, text]) => groups.set(`${by === "departure" ? "Departs" : "Arrives"} ${text.toLowerCase()}`, []));
  for (const s of services) groups.get(label(s))!.push(s);
  return [...groups].filter(([, list]) => list.length).map(([l, list]) => ({ label: l, services: list }));
}

/** How many filters are on. */
export const countFilters = (f: Filters): number =>
  f.kinds.length + f.types.length + f.depots.length + f.times.length + f.arrivals.length + Number(Boolean(f.text.trim())) + Number(f.maxFare !== null) + Number(f.minSeats > 0) + Number(f.bookable);

export function formatDuration(total: number | null): string {
  if (total === null) return "";
  const h = Math.floor(total / 60), m = total % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ");
}

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
