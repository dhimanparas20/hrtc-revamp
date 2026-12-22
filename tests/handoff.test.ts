import { describe, expect, it } from "vitest";
import { addDays, isBookableDate, isIsoDate, toHrtcDate, todayInIndia } from "@/lib/dates";
import { buildHandoff, cleanAlternateStop, concessionDiscount, fareSummary, validateBooking, type Passenger } from "@/lib/hrtc/handoff";

const adult: Passenger = { seat: "35", fare: 582, name: "Test User", age: "30", gender: "male" };
const child: Passenger = { seat: "36", fare: 582, name: "Test Child", age: "8", gender: "female" };
const contact = { mobile: "6000000000", email: "test@example.com" };

describe("validateBooking", () => {
  it("accepts a valid booking", () => expect(validateBooking([adult, child], contact)).toEqual({}));
  it("needs an adult", () => expect(validateBooking([child], contact).form).toBeTruthy());
  it("reports each bad field", () => {
    const errors = validateBooking([{ ...adult, name: "", age: "0", gender: "" }], { mobile: "123", email: "nope" });
    expect(Object.keys(errors).sort()).toEqual(["age-0", "email", "form", "gender-0", "mobile", "name-0"]);
  });
});

describe("fareSummary", () => {
  it("splits adult fares", () => expect(fareSummary([adult, { ...adult, seat: "34" }], 540)).toEqual({ adults: 2, children: 0, total: 1164, basic: 1080 }));
  it("does not split when children travel or the fare does not fit", () => {
    expect(fareSummary([adult, child], 540)).toMatchObject({ adults: 1, children: 1, basic: null });
    expect(fareSummary([adult], 600).basic).toBeNull();
    expect(fareSummary([adult], NaN).basic).toBeNull();
  });
});

describe("concessionDiscount", () => {
  const layout = (concessionPercent: number, forwardAdultFare = "540.0") =>
    ({ rows: 6, columns: 11, levels: 1, seats: [], maxPassengers: 1, cancellationNote: null, concessionPercent, cardRequired: false, supported: true, formFields: { forwardAdultFare } });
  it("takes the percentage off the basic fare, rounded down", () => {
    expect(concessionDiscount([adult], layout(10))).toBe(54);
    expect(concessionDiscount([adult], layout(30))).toBe(162);
    expect(concessionDiscount([adult], layout(10, "118.0"))).toBe(11);
    expect(concessionDiscount([adult], layout(0))).toBe(0);
  });
  it("gives no figure when it is not certain", () => {
    expect(concessionDiscount([adult, child], layout(10))).toBeNull();
    expect(concessionDiscount([adult], layout(10, "600"))).toBeNull();
    expect(concessionDiscount([adult], layout(10, ""))).toBeNull();
  });
});

describe("buildHandoff", () => {
  const handoff = buildHandoff({
    query: { from: "1", to: "2", date: "2027-01-05", serviceId: "3", routeId: "4", categoryId: "5", departure: "10:18", arrival: "20:00", arrivalDay: 0 },
    fromName: "A", toName: "B", passengers: [adult, child], contact,
    seats: {
      boarding: [], dropping: [], concessions: [], boardId: "1", dropId: "2", concessionId: "9",
      layout: { rows: 6, columns: 11, levels: 1, seats: [], maxPassengers: 6, cancellationNote: null, concessionPercent: 0, cardRequired: false, supported: true, formFields: { rows: "6" } },
    },
  });
  const all = (name: string) => handoff.fields.filter(([k]) => k === name).map(([, v]) => v);

  it("keeps passenger rows aligned", () => {
    expect(all("seatDetails")).toEqual(["35", "36"]);
    expect(all("categoryCodeId")).toEqual(["16", "17"]);
    expect(all("genderCodeId")).toEqual(["24", "25"]);
    expect(all("currSeatIndex")).toEqual(["2"]);
    expect(all("forwardTotalBasicFare")).toEqual(["1164.0"]);
  });
  it("sends an alternate stop that HRTC will accept", () => {
    expect(all("desiredBoardingPoint")).toEqual([""]);
    expect(cleanAlternateStop("Near Tara-Devi, gate 2!")).toBe("Near Tara-Devi gate 2");
    expect(cleanAlternateStop("a".repeat(40))).toHaveLength(30);
  });
  it("uses HRTC's date format and keeps personal data out of the URL", () => {
    expect(all("txtJourneyDate")).toEqual(["05/01/2027"]);
    expect(handoff.sessionUrl).not.toMatch(/Test|6000000000|example/);
    expect(handoff.action).toBe("https://online.hrtchp.com/oprs-web/booking/paxInfo.do");
  });
});

describe("dates", () => {
  it("uses the Indian calendar day", () => expect(todayInIndia(new Date("2026-12-22T19:00:00Z"))).toBe("2026-12-23"));
  it("checks the booking window", () => {
    expect(isBookableDate("2027-02-20", "2026-12-22")).toBe(true);
    expect(isBookableDate("2027-02-21", "2026-12-22")).toBe(false);
    expect(isBookableDate("2026-12-21", "2026-12-22")).toBe(false);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(toHrtcDate("2027-01-05")).toBe("05/01/2027");
  });
});
