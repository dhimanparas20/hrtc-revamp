import { toHrtcDate } from "../dates";
import type { SeatQuery } from "./types";

export const HRTC_BASE = "https://online.hrtchp.com/oprs-web";
/** Address inside the page HRTC shows to block automated visitors. */
export const HRTC_CHECK = "/oprs-web/browser-check";
export const HRTC_HOME = `${HRTC_BASE}/guest/home.do?h=1`;
/** HRTC's own pages for the steps it now allows only on its own site. */
export const HRTC_ENQUIRY = `${HRTC_BASE}/ticket/waitlist.do`;
export const HRTC_PAYMENT_STATUS = `${HRTC_BASE}/trxn/status/generate/otp.do`;
export const HRTC_CANCEL = `${HRTC_BASE}/guest/ticket/cancel.do`;

/**
 * HRTC's own results page for a trip. Since 25 December 2026 a booking may
 * only be started there: HRTC refuses forms posted from another website.
 */
export function hrtcResultsUrl(q: { from: string; to: string; date: string }): string {
  return `${HRTC_BASE}/avail/services.do?${new URLSearchParams({
    txtJourneyDate: toHrtcDate(q.date), startPlaceId: q.from, endPlaceId: q.to,
    ajaxAction: "fw", singleLady: "", qryType: "0",
  })}`;
}

/** The fields that open a bus's boarding points. HRTC's own pages send them as
 * a form body, so the server does too. */
export function boardingFields(q: SeatQuery): Record<string, string> {
  return {
    ajaxAction: "fw",
    txtJourneyDate: toHrtcDate(q.date),
    serviceId: q.serviceId,
    startPlaceId: q.from,
    routeCode: q.routeId,
    endPlaceId: q.to,
    serviceCategoryId: q.categoryId,
    rtDepartuteTime: q.departure,
    fwArrivalTime: q.arrival,
    arrivalDay: String(q.arrivalDay),
  };
}
