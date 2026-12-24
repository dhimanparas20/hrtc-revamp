import { EMAIL_PATTERN, MOBILE_PATTERN } from "./ticket-forms";
import type { SeatQuery, SeatResponse } from "./types";
import { hrtcResultsUrl } from "./urls";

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

export interface Handoff {
  /** HRTC's own results page for the trip, where the booking is finished. */
  resultsUrl: string;
}

/**
 * Since 25 December 2026 HRTC refuses a booking started on another website, so
 * the handoff is its own results page, not a form post.
 */
export function buildHandoff(query: SeatQuery): Handoff {
  return { resultsUrl: hrtcResultsUrl(query) };
}

const TARGET = "hrtc-booking";
let hrtcTab: Window | null = null;

/** Brings the HRTC tab forward. False when it was closed. */
export function focusHandoff(): boolean {
  if (!hrtcTab || hrtcTab.closed) return false;
  hrtcTab.focus();
  return true;
}

/**
 * Opens HRTC's own results page for the trip in a named tab. The visitor picks
 * the seat and pays on HRTC's pages, because HRTC no longer accepts a booking
 * started here. Must be called directly from a click.
 */
export function startHandoff(handoff: Handoff): Promise<"sent" | "blocked"> {
  const tab = window.open(handoff.resultsUrl, TARGET);
  if (!tab) return Promise.resolve("blocked");
  hrtcTab = tab;
  return Promise.resolve("sent");
}
