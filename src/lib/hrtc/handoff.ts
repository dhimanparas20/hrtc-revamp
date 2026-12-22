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

export const ALTERNATE_STOP_MAX = 30;
/** HRTC accepts only letters, numbers, spaces and hyphens here. */
export const cleanAlternateStop = (value: string) => value.replace(/[^A-Za-z0-9 -]/g, "").slice(0, ALTERNATE_STOP_MAX);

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

/**
 * `basic` is null when the split is not certain: with children, whose levies HRTC
 * works out later, or when HRTC's basic fare does not fit the seat price.
 */
export function fareSummary(passengers: Passenger[], basicFare: number) {
  const adults = passengers.filter(isAdult).length;
  const children = passengers.length - adults;
  const total = passengers.reduce((sum, p) => sum + p.fare, 0);
  const fits = basicFare > 0 && passengers.every((p) => basicFare <= p.fare);
  return { adults, children, total, basic: !children && fits ? basicFare * adults : null };
}

/**
 * The discount for the chosen concession, worked out the way HRTC's own page does it: a percentage
 * of the basic fare, rounded down. Tolls and levies are not discounted. Null when it is not certain.
 */
export function concessionDiscount(passengers: Passenger[], layout: SeatResponse["layout"]): number | null {
  if (!layout.concessionPercent || !passengers.length) return 0;
  const basic = Number(layout.formFields.forwardAdultFare);
  // HRTC gives a card concession to one passenger per booking.
  if (passengers.length !== 1 || !(basic > 0) || basic > passengers[0]!.fare) return null;
  return Math.floor((basic * layout.concessionPercent) / 100);
}

export interface HandoffInput {
  query: SeatQuery;
  fromName: string;
  toName: string;
  seats: SeatResponse;
  passengers: Passenger[];
  contact: Contact;
  /** A stop not on HRTC's list. The starting bus station has to confirm it. */
  alternateStop?: string;
}

export interface Handoff {
  sessionUrl: string;
  action: string;
  fields: Fields;
}

export function buildHandoff({ query: q, fromName, toName, seats, passengers, contact, alternateStop = "" }: HandoffInput): Handoff {
  // The full fare, even with a concession. HRTC takes the discount off itself.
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
    ["desiredBoardingPoint", cleanAlternateStop(alternateStop).trim()],
  ];
  return { sessionUrl: boardingUrl(q), action: `${HRTC_BASE}/booking/paxInfo.do`, fields };
}

const TARGET = "hrtc-booking";
let hrtcTab: Window | null = null;

/** Brings the HRTC tab forward. False when it was closed. */
export function focusHandoff(): boolean {
  if (!hrtcTab || hrtcTab.closed) return false;
  hrtcTab.focus();
  return true;
}

function submitHandoff(handoff: Handoff): void {
  postForm(handoff, TARGET);
}

/**
 * Opens HRTC in a new tab, waits until HRTC has started its own session there,
 * then posts the booking to that tab. Must be called directly from a click.
 */
export function startHandoff(handoff: Handoff): Promise<"sent" | "blocked" | "closed" | "timeout"> {
  const tab = window.open("", TARGET);
  if (!tab) return Promise.resolve("blocked");
  hrtcTab = tab;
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
