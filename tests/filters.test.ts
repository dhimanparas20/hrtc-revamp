import { describe, expect, it } from "vitest";
import { toHour12 } from "@/lib/dates";
import { countFilters, DEFAULT_ORDER, EMPTY_FILTERS, filterServices, groupServices, type Filters, type Order } from "@/lib/filters";
import type { BusService } from "@/lib/hrtc/types";

const bus = (number: string, departure: string, arrival: string, extra: Partial<BusService> = {}): BusService => ({
  serviceId: number, booking: { routeId: "1", categoryId: "1", arrivalDay: 0 }, number, busType: "ORDINARY", kind: "non-ac", depot: "SHIMLA", origin: "A", destination: "B",
  via: "SOLAN", departure, arrival, durationMinutes: 120, seats: 10, fare: 100, ...extra,
});
const buses = [
  bus("1", "20:00", "06:00", { booking: { routeId: "1", categoryId: "1", arrivalDay: 1 }, durationMinutes: 600, fare: 900, busType: "VOLVO", kind: "ac", depot: "MANDI" }),
  bus("2", "05:00", "23:00", { durationMinutes: null, seats: 2 }),
  bus("3", "09:00", "11:00", { booking: null, seats: 40, fare: 50, via: "KALKA" }),
];
const run = (f: Partial<Filters>, o: Partial<Order> = {}) => filterServices(buses, { ...EMPTY_FILTERS, ...f }, { ...DEFAULT_ORDER, ...o }).map((b) => b.number).join("");

describe("result filters", () => {
  it("starts with the earliest departure", () => expect(run({})).toBe("231"));
  it("reverses every order", () => {
    expect(run({}, { descending: true })).toBe("132");
    expect(run({}, { sort: "fare" })).toBe("321");
    expect(run({}, { sort: "seats", descending: true })).toBe("312");
  });
  it("puts an overnight arrival after a late one the same day", () => expect(run({}, { sort: "arrival" })).toBe("321"));
  it("keeps unknown journey times last both ways", () => {
    expect(run({}, { sort: "duration" })).toBe("312");
    expect(run({}, { sort: "duration", descending: true })).toBe("132");
  });
  it("filters by each field", () => {
    expect(run({ depots: ["MANDI"] })).toBe("1");
    expect(run({ types: ["ORDINARY"] })).toBe("23");
    expect(run({ times: ["early"] })).toBe("2");
    expect(run({ arrivals: ["morning"] })).toBe("31");
    expect(run({ maxFare: 100 })).toBe("23");
    expect(run({ minSeats: 4 })).toBe("31");
    expect(run({ bookable: true })).toBe("21");
    expect(run({ text: "kalka ordinary" })).toBe("3");
    expect(run({ kinds: ["ac"], maxFare: 100 })).toBe("");
  });
  it("counts active filters", () => expect(countFilters({ ...EMPTY_FILTERS, depots: ["A", "B"], bookable: true, text: " " })).toBe(3));
  it("groups without losing buses", () => {
    expect(groupServices(buses, "depot").map((g) => [g.label, g.services.length])).toEqual([["MANDI depot", 1], ["SHIMLA depot", 2]]);
    expect(groupServices(buses, "departure").map((g) => g.label)).toEqual(["Departs before 06:00", "Departs 06:00 to 12:00", "Departs after 18:00"]);
    expect(groupServices(buses, "none")[0]!.services).toHaveLength(3);
  });
});

describe("12-hour times", () => {
  it.each([["00:05", "12:05 AM"], ["12:00", "12:00 PM"], ["9:30", "9:30 AM"], ["06:12 to 17:00", "6:12 AM to 5:00 PM"], ["23-Dec-2026, 04:50 HRS", "23-Dec-2026, 4:50 AM"],
    ["upto 25-Dec-2026 03:40 hours Only.", "upto 25-Dec-2026 3:40 AM Only."], ["10:20:30", "10:20:30"], ["24:10", "24:10"], ["1268", "1268"]])("%s", (from, to) => expect(toHour12(from)).toBe(to));
});
