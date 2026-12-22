export interface Place {
  id: string;
  name: string;
}

export type BusKind = "ac" | "non-ac" | "sleeper" | "electric" | "other";

export interface BusService {
  serviceId: string;
  /** Null when HRTC only sells this service at its counters. */
  booking: { routeId: string; categoryId: string; arrivalDay: number } | null;
  number: string;
  busType: string;
  kind: BusKind;
  depot: string;
  origin: string;
  destination: string;
  via: string;
  /** Set by our API when enough towns in the note are known to draw a map. */
  mapped?: boolean;
  departure: string;
  arrival: string;
  durationMinutes: number | null;
  seats: number;
  fare: number;
}

export interface SearchResult {
  services: BusService[];
  /** Message from HRTC itself, e.g. the advance booking limit. */
  notice: string | null;
  fetchedAt: string;
}

export interface StopOption {
  id: string;
  name: string;
  time: string;
}

export interface Concession {
  id: string;
  name: string;
}

export interface BoardingInfo {
  boarding: StopOption[];
  dropping: StopOption[];
  standardConcessionId: string | null;
  /** "No Discount" first, then the card concessions this app can book. */
  concessions: Concession[];
  perPassengerConcession: boolean;
}

export type SeatStatus = "available" | "booked" | "ladies" | "blocked" | "conductor";

export interface Seat {
  key: string;
  number: string | null;
  status: SeatStatus;
  fare: number | null;
  position: "window" | "aisle" | null;
  level: number;
  row: number;
  column: number;
}

export interface SeatLayout {
  rows: number;
  columns: number;
  levels: number;
  seats: Seat[];
  maxPassengers: number;
  cancellationNote: string | null;
  /** Percentage HRTC takes off the basic fare for the chosen concession. */
  concessionPercent: number;
  /** True when HRTC wants the card number up front, which this app does not collect. */
  cardRequired: boolean;
  /** False when HRTC uses a booking style this app does not reproduce. */
  supported: boolean;
  /** Non-personal hidden values that HRTC expects back with the booking. */
  formFields: Record<string, string>;
}

export interface SeatResponse {
  boarding: StopOption[];
  dropping: StopOption[];
  boardId: string;
  dropId: string;
  concessions: Concession[];
  concessionId: string;
  layout: SeatLayout;
}

export interface SeatQuery {
  from: string;
  to: string;
  date: string;
  serviceId: string;
  routeId: string;
  categoryId: string;
  departure: string;
  arrival: string;
  arrivalDay: number;
}

export interface TicketLeg {
  title: string;
  /** Label and value pairs in HRTC's own order. */
  details: [string, string][];
  passengers: { seat: string; name: string; age: string; gender: string }[];
}

export type TicketLookup =
  | { status: "found"; legs: TicketLeg[] }
  | { status: "rejected"; message: string }
  /** HRTC answered with a page this app cannot read. The visitor can open it on HRTC. */
  | { status: "unreadable" };

export type ServiceStatusLookup =
  | { status: "found"; details: [string, string][] }
  | { status: "rejected"; message: string };
