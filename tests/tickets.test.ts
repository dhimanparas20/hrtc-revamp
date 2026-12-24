import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HrtcParseError } from "@/lib/hrtc/parsers";
import { serviceStatusForm, ticketForm } from "@/lib/hrtc/ticket-forms";
import { parseServiceStatus, parseTicket } from "@/lib/hrtc/ticket-parsers";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), "utf8");

describe("ticket page", () => {
  it("reads journey, fare and passengers", () => {
    const result = parseTicket(fixture("ticket"));
    if (result.status !== "found") throw new Error(result.status);
    expect(result.legs[0]!.title).toBe("Onward Journey Ticket Details");
    expect(Object.fromEntries(result.legs[0]!.details)).toEqual({
      "OB. Ref. No": "OB00000000000000", "SERVICE NO": "128", "SERVICE CLASS": "ORDINARY",
      SOURCE: "SHIMLA ISBT TUTIKANDI", "JOURNEY DATE": "05-Jan-2027", "DEP.TIME FROM SOURCE (24HRS FORMAT)": "10:18 HRS",
      DESTINATION: "DELHI ISBT KASHMIRI GATE", STATUS: "PAYMENT PENDING",
      "BOARDING PLACE": "SHIMLA ISBT TUTIKANDI", "ALIGHTING POINT": "DELHI ISBT KASHMIRI GATE",
      "No. of Seats": "1( Adults: 1 Children: 0)", "Up Distance": "383(KM)",
      "Toll Fee": "31", "Service Charges": "9", "Ticket Amount": "591",
    });
    expect(result.legs[0]!.passengers).toEqual([{ seat: "35", name: "TEST USER", age: "30", gender: "MALE" }]);
  });
  it("passes on HRTC's message for an unknown ticket", () => {
    expect(parseTicket(fixture("ticket-missing"))).toEqual({ status: "rejected", message: "Please enter valid Ticket Number." });
  });
  it("does not show a partial ticket", () => {
    expect(parseTicket(fixture("ticket").replace("JOURNEY DATE", "SOMETHING"))).toEqual({ status: "unreadable" });
    expect(parseTicket("<p>New design</p>")).toEqual({ status: "unreadable" });
  });
});

describe("bus status page", () => {
  it("reads the status", () => {
    expect(parseServiceStatus(fixture("bus-status"))).toEqual({
      status: "found", details: [["SERVICE NO", "128"], ["Departure Date", "23/12/2026"], ["Service Status", "Operation"]],
    });
  });
  it("rejects an unknown page", () => expect(() => parseServiceStatus("<p></p>")).toThrow(HrtcParseError));
});

describe("HRTC forms", () => {
  it("never puts personal details in the URL", () => {
    const forms = [
      ticketForm("a1234567", "6000000000"),
      serviceStatusForm({ by: "ticket", ticket: "a1234567" }),
    ];
    for (const f of forms) expect(f.action).not.toMatch(/1234567|6000000000|example/i);
  });
});
