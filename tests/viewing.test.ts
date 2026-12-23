import { describe, expect, it } from "vitest";
import { countByService, viewingSchema } from "@/lib/viewing";

const visitor = "3f2b8c1a-9d4e-4f6a-8b2c-1e5d7a9c0b34";

describe("who has a bus open", () => {
  it("counts people on each bus", () =>
    expect(countByService(["211|a", "211|b", "305|a", "junk"])).toEqual({ "211": 2, "305": 1 }));

  it.each([
    ["a made-up visitor", { visitor: "me" }],
    ["a bus with a separator", { service: "211|x" }],
    ["a bad date", { date: "tomorrow" }],
  ])("refuses %s", (_, change) =>
    expect(viewingSchema.safeParse({ date: "2026-12-25", service: "211", visitor, ...change }).success).toBe(false));
});
