import { describe, expect, it } from "vitest";
import { stripDays } from "@/components/date-strip";
import { googleCalendarUrl, icsFile } from "@/lib/calendar";
import { mergeSaved, parseSaved } from "@/lib/saved-passengers";
import { whatsappUrl } from "@/lib/share";

const trip = { from: "SHIMLA", to: "DELHI", date: "2026-12-25", departure: "20:30", durationMinutes: 600, busType: "Volvo, AC", number: "12", board: "ISBT; Shimla", seats: ["4", "5"] };

describe("calendar", () => {
  it("writes India time as UTC and escapes special characters", () => {
    const ics = icsFile(trip, 0)!;
    expect(ics).toContain("DTSTART:20261225T150000Z\r\nDTEND:20261226T010000Z");
    expect(ics).toContain("LOCATION:ISBT\\; Shimla");
    expect(ics).toContain("Volvo\\, AC");
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  it("does not guess an arrival", () => {
    expect(icsFile({ ...trip, durationMinutes: null }, 0)).toContain("DTEND:20261225T150000Z");
    expect(new URL(googleCalendarUrl(trip)!).searchParams.get("dates")).toBe("20261225T150000Z/20261226T010000Z");
  });
});

describe("saved passengers", () => {
  const contact = { mobile: "9999999999", email: "a@example.com" };
  const person = (name: string, age = "30") => ({ seat: "1", fare: 1, name, age, gender: "male" as const });
  it("keeps the newest details once for each name, up to six, without seats or fares", () => {
    const first = mergeSaved(null, [person("Asha"), person("Ravi")], contact);
    const next = mergeSaved(first, [person("asha", "31"), ...["B", "C", "D", "E", "F"].map((n) => person(n))], contact);
    expect(next.people).toHaveLength(6);
    expect(next.people[0]).toEqual({ name: "asha", age: "31", gender: "male" });
  });
  it("ignores damaged data", () => {
    for (const raw of [null, "", "[]", "{}", '{"people":[{"name":1}],"contact":{}}']) expect(parseSaved(raw)).toBeNull();
    expect(parseSaved(JSON.stringify(mergeSaved(null, [person("Asha")], contact)))?.contact).toEqual(contact);
  });
});

it("shares a link that opens the same search", () => {
  const url = whatsappUrl({ service: { departure: "20:30", arrival: "06:30", busType: "Volvo", fare: 900 }, from: { id: "1", name: "A & B" }, to: { id: "2", name: "C" }, date: "2026-12-25", origin: "https://x.test", t: (s) => s, time: (s) => s, day: "Fri, 25 Dec" });
  const text = new URL(url).searchParams.get("text")!;
  expect(text).toContain("₹900");
  expect(text).toContain("https://x.test/search?from=1&fromName=A+%26+B&to=2&toName=C&date=2026-12-25&utm_source=whatsapp");
});

it("shows a week of dates that can be booked", () => {
  expect(stripDays("2026-12-23", "2026-12-23", "2026-12-23")[0]).toBe("2026-12-23");
  expect(stripDays("2026-12-30", "2026-12-23", "2026-12-23")[0]).toBe("2026-12-28");
  expect(stripDays("2026-12-30", "2026-12-23", "2026-12-29")[0]).toBe("2026-12-29");
  expect(stripDays("2027-02-21", "2026-12-23", "2026-12-23")).toEqual(["2027-02-19", "2027-02-20", "2027-02-21"]);
});
