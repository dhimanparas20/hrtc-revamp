import { describe, expect, it } from "vitest";
import { countdown, HOLD_MS, parseHold, seatsFree } from "@/lib/hold";
import type { SeatLayout } from "@/lib/hrtc/types";

const hold = { bus: "3|2027-01-05", seats: ["36"], at: 1_000 };

describe("seat hold", () => {
  it("lasts for the hold time, on the same bus and date only", () => {
    const raw = JSON.stringify(hold);
    expect(parseHold(raw, hold.bus, 2_000)).toEqual(hold);
    expect(parseHold(raw, hold.bus, 1_000 + HOLD_MS)).toBeNull();
    expect(parseHold(raw, "3|2027-01-06", 2_000)).toBeNull();
    expect(parseHold(raw, hold.bus, 0)).toBeNull();
  });
  it("ignores damaged storage", () => {
    for (const raw of [null, "", "null", "{}", '{"bus":"3|2027-01-05","at":1000}']) expect(parseHold(raw, hold.bus, 2_000)).toBeNull();
  });
  it("needs every seat to be free", () => {
    const layout = { seats: [{ number: "35", status: "available" }, { number: "36", status: "booked" }] } as SeatLayout;
    expect(seatsFree(layout, ["35"])).toBe(true);
    expect(seatsFree(layout, ["35", "36"])).toBe(false);
    expect(seatsFree(layout, ["99"])).toBe(false);
  });
  it("shows minutes and seconds", () => {
    expect(countdown(HOLD_MS)).toBe("20:00");
    expect(countdown(61_000)).toBe("1:01");
    expect(countdown(-5)).toBe("0:00");
  });
});
