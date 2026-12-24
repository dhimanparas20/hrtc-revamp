import { toHrtcDate } from "../dates";
import type { SeatQuery } from "./types";

export const HRTC_BASE = "https://online.hrtchp.com/oprs-web";
/** Address inside the page HRTC shows to block automated visitors. */
export const HRTC_CHECK = "/oprs-web/browser-check";
export const HRTC_HOME = `${HRTC_BASE}/guest/home.do?h=1`;

/** The fields that open a bus's boarding points. HRTC's own pages send them as
 * a form body, so the server does too; the handoff tab opens them as a URL. */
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

/** Opening this URL also starts the HRTC guest session that a booking needs. */
export function boardingUrl(q: SeatQuery): string {
  return `${HRTC_BASE}/ajax/forward/layout/boardPoints.do?${new URLSearchParams(boardingFields(q))}`;
}
