import { describe, expect, it } from "vitest";
import { allowed, allowedMethod, MAX_BODY } from "../fetcher/validate.mjs";

describe("fetcher allowlist", () => {
  it("allows the pages the app reads", () => {
    expect(allowed("https://online.hrtchp.com/oprs-web/guest/home.do?h=1")).toBe(true);
    expect(allowed("https://online.hrtchp.com/oprs-web/ajax/endPlaces/load.do?startPlaceId=1498552981293")).toBe(true);
    expect(allowed("https://online.hrtchp.com/oprs-web/forward/booking/avail/services.do?txtJourneyDate=25/12/2026")).toBe(true);
    expect(allowed("https://online.hrtchp.com/oprs-web/avail/services.do")).toBe(true);
    expect(allowed("https://online.hrtchp.com/oprs-web/ajax/forward/layout/boardPoints.do?ajaxAction=fw")).toBe(true);
    expect(allowed("https://online.hrtchp.com/oprs-web/ajax/forward/layout/view.do?searchType=0")).toBe(true);
    expect(allowed("https://online.hrtchp.com/oprs-web/tickets/status/serviceDetails.do")).toBe(true);
  });

  it("never allows the ticket page, a booking, another host, or plain http", () => {
    // A ticket number and a mobile number are personal data (rules 2 and 3).
    expect(allowed("https://online.hrtchp.com/oprs-web/tickets/status.do?isTranxSuccess=1&pnrSearch=1")).toBe(false);
    // Submitting a booking holds a real seat; this service only reads.
    expect(allowed("https://online.hrtchp.com/oprs-web/booking/paxInfo.do")).toBe(false);
    expect(allowed("https://evil.example.com/oprs-web/guest/home.do")).toBe(false);
    expect(allowed("http://online.hrtchp.com/oprs-web/guest/home.do")).toBe(false);
    expect(allowed("https://online.hrtchp.com/oprs-web/booking/generate/otp.do")).toBe(false);
    expect(allowed("https://online.hrtchp.com/admin")).toBe(false);
    expect(allowed("not a url")).toBe(false);
  });

  it("limits request size and methods", () => {
    expect(MAX_BODY).toBeLessThan(16384);
    expect(allowedMethod("GET")).toBe(true);
    expect(allowedMethod("POST")).toBe(true);
    expect(allowedMethod("PUT")).toBe(false);
    expect(allowedMethod("DELETE")).toBe(false);
  });
});
