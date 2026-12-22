import { toHrtcDate } from "../dates";
import { postForm } from "./post-form";
import { EMAIL_PATTERN, MOBILE_PATTERN, type Fields } from "./ticket-forms";
import type { SeatQuery, SeatResponse } from "./types";
import { HRTC_BASE, boardingUrl } from "./urls";

export type Gender = "male" | "female" | "transgender";

export interface Passenger {
  seat: string;
  fare: number;
  name: string;
  age: string;
  gender: Gender | "";
}

export interface Contact {
  mobile: string;
  email: string;
}

const GENDER_ID: Record<Gender, string> = { male: "24", female: "25", transgender: "27" };
const MAX_CHILD_AGE = 11;
const isAdult = (p: Passenger) => Number(p.age) > MAX_CHILD_AGE;

export type BookingErrors = Record<string, string>;

/** Same checks as HRTC's own form, so mistakes show up before the handoff. */
export function validateBooking(passengers: Passenger[], contact: Contact): BookingErrors {
  const errors: BookingErrors = {};
  passengers.forEach((p, i) => {
    if (!/^[A-Za-z][A-Za-z .']{1,49}$/.test(p.name.trim())) errors[`name-${i}`] = "Enter the name in English letters";
    if (!/^\d{1,3}$/.test(p.age) || Number(p.age) < 1 || Number(p.age) > 120) errors[`age-${i}`] = "Enter an age from 1 to 120";
    if (!p.gender) errors[`gender-${i}`] = "Select a gender";
    else if (p.gender === "transgender" && !errors[`age-${i}`] && !isAdult(p)) {
      errors[`gender-${i}`] = "HRTC accepts this option for passengers aged 12 and over";
    }
  });
  if (!MOBILE_PATTERN.test(contact.mobile)) errors.mobile = "Enter a 10-digit Indian mobile number";
  if (!EMAIL_PATTERN.test(contact.email)) errors.email = "Enter a valid email address";
  if (passengers.length && passengers.every((p) => p.age && !isAdult(p))) {
    errors.form = "At least one passenger must be 12 or older.";
  }
  return errors;
}

export interface HandoffInput {
  query: SeatQuery;
  fromName: string;
  toName: string;
  seats: SeatResponse;
  passengers: Passenger[];
  contact: Contact;
}

export interface Handoff {
  sessionUrl: string;
  action: string;
  fields: Fields;
}

export function buildHandoff({ query: q, fromName, toName, seats, passengers, contact }: HandoffInput): Handoff {
  const total = passengers.reduce((sum, p) => sum + p.fare, 0);
  const fields: Fields = [
    ["ajaxAction", "bookTickets"], ["contextPath", "/oprs-web"], ["refineDays", "0"], ["maxAgeCh", String(MAX_CHILD_AGE)],
    ["forwardServiceId", q.serviceId], ["fwDepartureDay", "0"], ["fwArrivalDay", "0"],
    ["categoryIdForward", q.categoryId], ["srvcRtId", q.routeId], ["intraFlag", "null"],
    ["startPlaceId", q.from], ["fromPlaceName", fromName], ["endPlaceId", q.to], ["toPlaceName", toName],
    ["txtJourneyDate", toHrtcDate(q.date)], ["txtReturnJourneyDate", ""],
    ["fwArrivalTime", q.arrival], ["arrivalDay", String(q.arrivalDay)],
    ["onwardBoardId", seats.boardId], ["onwardDroppingId", seats.dropId], ["concessionId", seats.concessionId],
    ...Object.entries(seats.layout.formFields),
    ["currSeatIndex", String(passengers.length)],
    ["forwardTotalBasicFare", total.toFixed(1)], ["returnTotalBasicFare", "0.0"],
    ["bookedByName", ""], ["mobileNo", contact.mobile], ["email", contact.email],
    ...passengers.flatMap((p): [string, string][] => [
      ["categoryCodeId", isAdult(p) ? "16" : "17"],
      ["genderCodeId", p.gender ? GENDER_ID[p.gender] : ""],
      ["passengerName", p.name.trim().toUpperCase()],
      ["passengerAge", p.age],
      ["seatDetails", p.seat],
    ]),
    ["desiredBoardingPoint", ""],
  ];
  return { sessionUrl: boardingUrl(q), action: `${HRTC_BASE}/booking/paxInfo.do`, fields };
}

const TARGET = "hrtc-booking";

export function submitHandoff(handoff: Handoff): void {
  postForm(handoff, TARGET);
}

/**
 * Opens HRTC in a new tab, waits until HRTC has started its own session there,
 * then posts the booking to that tab. Must be called directly from a click.
 */
export function startHandoff(handoff: Handoff): Promise<"sent" | "blocked" | "closed" | "timeout"> {
  const tab = window.open("", TARGET);
  if (!tab) return Promise.resolve("blocked");
  try {
    tab.document.title = "Opening HRTC";
    tab.document.body.textContent = "Opening HRTC. Your booking details will load in a moment.";
  } catch {
    // The tab is still on HRTC from an earlier attempt.
  }
  const wasOnHrtc = !isReadable(tab);
  tab.location.href = handoff.sessionUrl;

  return new Promise((resolve) => {
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - started;
      if (tab.closed) return finish("closed");
      // The tab becomes unreadable once HRTC's response, with its session cookie, arrives.
      const ready = wasOnHrtc ? elapsed > 3_000 : !isReadable(tab);
      if (ready) {
        submitHandoff(handoff);
        return finish("sent");
      }
      if (elapsed > 20_000) finish("timeout");
    }, 150);
    function finish(result: "sent" | "closed" | "timeout") {
      clearInterval(timer);
      resolve(result);
    }
  });
}

function isReadable(tab: Window): boolean {
  try {
    return typeof tab.location.href === "string";
  } catch {
    return false;
  }
}
