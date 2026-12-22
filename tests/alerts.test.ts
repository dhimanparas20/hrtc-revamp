import { describe, expect, it } from "vitest";
import { checkReport, emptyReport, hasPrivateDetails, isContact, matchesRoute } from "@/lib/alerts/types";
import { checkFeedback } from "@/lib/feedback/types";
import { eventSchema } from "@/lib/analytics/events";

const id = "11111111-1111-4111-8111-111111111111";

describe("tracking accepts no personal data", () => {
  const event = { v: id, s: id, e: "search", from: "1", to: "2", date: "2026-12-25", n: 4 };
  it("takes a plain event", () => expect(eventSchema.safeParse(event).success).toBe(true));
  it("takes device details", () => expect(eventSchema.safeParse({ ...event, screen: "390x844", lang: "en-IN", tz: "Asia/Kolkata", net: "4g" }).success).toBe(true));
  it.each([{ name: "A Person" }, { mobile: "6000000000" }, { bus: "a@b.com" }, { ref: "https://x.com/?email=a" }, { from: "Shimla" }, { e: "other" }])("refuses %o", (extra) => {
    expect(eventSchema.safeParse({ ...event, ...extra }).success).toBe(false);
  });
});

describe("reports", () => {
  it("spots phone numbers and emails", () => {
    expect(hasPrivateDetails("call 98765 43210 now")).toBe(true);
    expect(hasPrivateDetails("mail a.b@example.com")).toBe(true);
    expect(hasPrivateDetails("bus HP 63 1234 stopped at 10:30")).toBe(false);
  });
  it("needs a place and a description", () => {
    const errors = checkReport(emptyReport());
    expect(Object.keys(errors).length).toBeGreaterThan(0);
  });
  it("checks contacts", () => {
    expect(isContact("6000000000")).toBe(true);
    expect(isContact("a@example.com")).toBe(true);
    expect(isContact("hello")).toBe(false);
  });
});

describe("alerts on a search", () => {
  const stop = (id: string) => ({ id, name: id });
  it("match the route both ways, or the bus", () => {
    expect(matchesRoute({ from: stop("1"), to: stop("2") }, "2", "1", [])).toBe(true);
    expect(matchesRoute({ from: stop("1") }, "1", "2", [])).toBe(true);
    expect(matchesRoute({ from: stop("1"), to: stop("3") }, "1", "2", [])).toBe(false);
    expect(matchesRoute({ bus: "a12" }, "1", "2", ["A12"])).toBe(true);
    expect(matchesRoute({}, "1", "2", ["A12"])).toBe(false);
  });
});

describe("feedback", () => {
  const ok = { kind: "bug" as const, name: "Test", email: "a+b@example.travel", text: "The page did not load" };
  it("needs a name and a description, not an email", () => {
    expect(checkFeedback(ok)).toEqual({});
    expect(Object.keys(checkFeedback({ ...ok, name: " ", email: "nope", text: "" }))).toEqual(["name", "email", "text"]);
  });
  it("stops at 500 words", () => {
    expect(checkFeedback({ ...ok, text: "word ".repeat(500) })).toEqual({});
    expect(checkFeedback({ ...ok, text: "word ".repeat(501) }).text).toContain("501");
  });
});
