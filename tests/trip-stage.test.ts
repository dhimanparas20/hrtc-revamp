import { expect, it } from "vitest";
import { tripStage } from "@/lib/dates";

it("places a bus by its timetable", () => {
  const at = (now: string, duration: number | null = 425) => tripStage("2026-12-23", "17:25", duration, now);
  expect(at("2026-12-23T17:25")).toBe("waiting");
  expect(at("2026-12-23T17:26")).toBe("left");
  expect(at("2026-12-24T00:29")).toBe("left");
  expect(at("2026-12-24T00:30")).toBe("finished");
  expect(at("2026-12-24T09:00", null)).toBe("left");
  expect(at("2026-12-22T23:00")).toBe("waiting");
  expect(at("")).toBe("waiting");
  expect(tripStage("2026-12-23", "4:50", 60, "2026-12-23T05:00")).toBe("left");
  expect(tripStage("2026-12-23", "--", 60, "2026-12-23T05:00")).toBe("waiting");
});
