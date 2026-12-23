import { describe, expect, it } from "vitest";
import { connect, HUBS, hubsFor, inTurns, nearbyDays } from "@/lib/connections";
import type { BusService } from "@/lib/hrtc/types";

const bus = (departure: string, durationMinutes: number | null, booking = true) =>
  ({ serviceId: departure, departure, arrival: "00:00", busType: "Ordinary", fare: 100, durationMinutes, booking: booking ? { routeId: "1", categoryId: "1", arrivalDay: 0 } : null }) as BusService;
const hub = HUBS[1]!;

describe("connect", () => {
  it("picks the quickest pair with time to change", () => {
    const c = connect(hub, [bus("08:00", 240), bus("06:00", 240)], [bus("12:30", 180), bus("13:15", 180), bus("15:00", 120)]);
    expect(c).toMatchObject({ first: { departure: "08:00" }, second: { departure: "13:15" }, waitMinutes: 75, totalMinutes: 495 });
  });
  it("refuses a short change, a very long wait and buses sold only at counters", () => {
    expect(connect(hub, [bus("08:00", 240)], [bus("12:59", 60)])).toBeNull();
    expect(connect(hub, [bus("08:00", 60)], [bus("15:01", 60)])).toBeNull();
    expect(connect(hub, [bus("08:00", 240, false)], [bus("13:15", 60)])).toBeNull();
  });
  it("never guesses an unknown arrival, and skips buses that have left", () => {
    expect(connect(hub, [bus("08:00", null)], [bus("13:15", 60)])).toBeNull();
    expect(connect(hub, [bus("08:00", 240)], [bus("13:15", 60)], 8 * 60 + 1)).toBeNull();
  });
  it("does not join a bus that arrives after midnight to a morning bus", () => {
    expect(connect(hub, [bus("22:00", 600)], [bus("09:30", 60)])).toBeNull();
  });
});

it("leaves out hubs in the towns searched", () => {
  const list = hubsFor({ id: "1497344070950", name: "HAMIRPUR" }, { id: "1497953766213", name: "CHANDIGARH 17" }).map((h) => h.name);
  expect(list).not.toContain("HAMIRPUR");
  expect(list).not.toContain("CHANDIGARH 43");
  expect(list).toContain("MANDI");
});

it("keeps days inside the booking window", () => {
  expect(nearbyDays("2026-12-24", "2026-12-23", "2026-12-26")).toEqual(["2026-12-25", "2026-12-26", "2026-12-23"]);
});

it("works through a list a few at a time, in order", async () => {
  let running = 0, most = 0;
  const out = await inTurns([1, 2, 3, 4, 5], 2, async (n) => { most = Math.max(most, ++running); await new Promise((r) => setTimeout(r, 2)); running--; return n * 2; });
  expect(out).toEqual([2, 4, 6, 8, 10]);
  expect(most).toBe(2);
});
