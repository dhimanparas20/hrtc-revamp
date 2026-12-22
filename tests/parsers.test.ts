import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HrtcParseError, normalisePlaces, parseBoarding, parseLayout, parseOrigins, parseServices,
} from "@/lib/hrtc/parsers";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), "utf8");
const TIMEOUT_PAGE = '<script>location.href="/oprs-web/login/timeout.do"</script>';

describe("places", () => {
  it("reads the origin list", () => {
    const places = parseOrigins(fixture("home"));
    expect(places.length).toBeGreaterThan(1300);
    expect(places).toContainEqual({ id: "1497338854193", name: "SHIMLA ISBT TUTIKANDI" });
  });
  it("labels repeated names and drops bad rows", () => {
    expect(normalisePlaces([{ id: "1", value: "AGHAR " }, { id: "2", value: "AGHAR" }, { id: "2", value: "AGHAR" }, { id: "x", value: "BAD" }]))
      .toEqual([{ id: "1", name: "AGHAR" }, { id: "2", name: "AGHAR (2)" }]);
  });
});

describe("services", () => {
  it("reads every bus", () => {
    const { services } = parseServices(fixture("services"));
    expect(services).toHaveLength(19);
    expect(services[0]).toEqual({
      serviceId: "1498848557908",
      booking: { routeId: "1712735634424", categoryId: "1498848557912", arrivalDay: 0 },
      number: "1", busType: "HIMSUTA AC VOLVO 2X2", kind: "ac", depot: "DW TARADEVI",
      origin: "SHIMLA ISBT TUTIKANDI", destination: "HIMACHAL BHAWAN DELHI",
      via: "KALKA BYPASS · PANCHKULA · CHANDIGARH · ZIRAKPUR",
      departure: "08:30", arrival: "17:30", durationMinutes: 540, seats: 33, fare: 1191,
    });
  });
  it("accepts a page without buses", () => {
    expect(parseServices(fixture("empty")).services).toEqual([]);
  });
  it("rejects an unrelated page", () => {
    expect(() => parseServices(TIMEOUT_PAGE)).toThrow(HrtcParseError);
  });
});

describe("boarding points", () => {
  it("reads stops and the standard fare", () => {
    expect(parseBoarding(fixture("board"))).toEqual({
      boarding: [{ id: "1497338854193", name: "SHIMLA ISBT TUTIKANDI", time: "08:30" }],
      dropping: [{ id: "1497516974425", name: "DELHI ISBT KASHMIRI GATE", time: "17:30" }],
      standardConcessionId: "1497426580337",
      concessions: [{ id: "1497426580337", name: "No Discount" }, { id: "1497426792080", name: "Smart Card" }],
      perPassengerConcession: false,
    });
  });
});

describe("concessions", () => {
  const html = fixture("board");
  it("offers the cards HRTC lists and leaves out ones with other rules", () => {
    const more = html.replace("Smart Card</option>", 'Smart Card</option><option value="1497427500921">Samman Card</option><option value="1497427668285">Woman Discount</option>');
    expect(parseBoarding(more).concessions.map((c) => c.name)).toEqual(["No Discount", "Smart Card", "Samman Card"]);
  });
  it("reads the discount and spots a card number request", () => {
    const page = fixture("layout-ordinary");
    expect(parseLayout(page)).toMatchObject({ concessionPercent: 0, cardRequired: false });
    const card = page.replace('name="concessionPercent" value="0.0"', 'name="concessionPercent" value="30.0"');
    expect(parseLayout(card)).toMatchObject({ concessionPercent: 30, cardRequired: false });
    expect(parseLayout(card.replace("</table>", '<input name="cardNumber" id="cardNumber"></table>')).cardRequired).toBe(true);
  });
});

describe("seat layout", () => {
  it("reads a Volvo", () => {
    const layout = parseLayout(fixture("layout"));
    expect(layout).toMatchObject({ rows: 5, columns: 11, levels: 1, maxPassengers: 6, supported: true });
    expect(layout.cancellationNote).toContain("04:30");
    expect(layout.seats.find((s) => s.number === "12")).toMatchObject({
      status: "available", fare: 1191, position: "window", row: 0, column: 3,
    });
    expect(layout.formFields).toMatchObject({ forwardAdultFare: "1092.0", serviceTypeId: "47", bankTxnAmount: "1.5" });
  });
  it("reads a 3x2 bus with conductor and blocked seats", () => {
    const layout = parseLayout(fixture("layout-ordinary"));
    const count = (status: string) => layout.seats.filter((s) => s.status === status).length;
    expect(layout.rows).toBe(6);
    expect(count("conductor")).toBe(1);
    expect(count("available")).toBe(36);
    expect(new Set(layout.seats.map((s) => `${s.level}:${s.row}:${s.column}`)).size).toBe(layout.seats.length);
  });
  it("rejects the session timeout page", () => {
    expect(() => parseLayout(TIMEOUT_PAGE)).toThrow(HrtcParseError);
  });
});
