import "server-only";
import { toHrtcDate } from "../dates";
import { cached, type CachePolicy } from "../cache";
import {
  HrtcParseError, normalisePlaces, parseBoarding, parseLayout, parseOrigins, parseServices,
} from "./parsers";
import { parseServiceStatus, parseTicket } from "./ticket-parsers";
import { serviceStatusForm, ticketForm, type HrtcForm, type ServiceStatusQuery } from "./ticket-forms";
import type { Place, SearchResult, SeatQuery, SeatResponse, ServiceStatusLookup, TicketLookup } from "./types";
import { HRTC_BASE, HRTC_HOME, boardingUrl } from "./urls";

export type HrtcErrorCode = "timeout" | "unavailable" | "changed" | "unsupported";

export class HrtcError extends Error {
  constructor(readonly code: HrtcErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "HrtcError";
  }
}

const TIMEOUT_MS = 12_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Stops rarely change, so an old list beats an error while HRTC is down.
// Seat counts move quickly, so buses are kept only briefly. Seat maps and tickets are never cached.
const ORIGINS: CachePolicy = { freshMs: 12 * HOUR, staleMs: 7 * DAY };
const DESTINATIONS: CachePolicy = { freshMs: 6 * HOUR, staleMs: 7 * DAY };
const SERVICES: CachePolicy = { freshMs: 30_000, staleMs: MINUTE };
// For the public route pages, which show times and fares but no seat counts.
const TIMETABLE: CachePolicy = { freshMs: 6 * HOUR, staleMs: 18 * HOUR };
const BUS_STATUS: CachePolicy = { freshMs: MINUTE, staleMs: 0 };

async function request(url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    if (cause instanceof Error && cause.name === "TimeoutError") {
      throw new HrtcError("timeout", "HRTC took too long to respond.", { cause });
    }
    throw new HrtcError("unavailable", "HRTC could not be reached.", { cause });
  }
  if (!res.ok) throw new HrtcError("unavailable", `HRTC responded with status ${res.status}.`);
  return res;
}

async function parsed<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (cause) {
    if (cause instanceof HrtcParseError || cause instanceof SyntaxError) {
      throw new HrtcError("changed", "HRTC returned a page this app does not recognise.", { cause });
    }
    throw cause;
  }
}

export function getOrigins(): Promise<Place[]> {
  return cached("origins", ORIGINS, () =>
    parsed(async () => parseOrigins(await (await request(HRTC_HOME)).text())));
}

export function getDestinations(originId: string): Promise<Place[]> {
  return cached(`destinations:${originId}`, DESTINATIONS, () =>
    parsed(async () => {
      const res = await request(`${HRTC_BASE}/ajax/endPlaces/load.do?startPlaceId=${originId}`);
      const data: unknown = JSON.parse(await res.text());
      return Array.isArray(data) ? normalisePlaces(data) : [];
    }));
}

async function loadServices(from: string, to: string, date: string): Promise<SearchResult> {
  return parsed(async () => {
    const params = new URLSearchParams({
      txtJourneyDate: toHrtcDate(date), startPlaceId: from, endPlaceId: to,
      ajaxAction: "fw", singleLady: "", qryType: "0",
    });
    const res = await request(`${HRTC_BASE}/forward/booking/avail/services.do?${params}`, { method: "POST" });
    return { ...parseServices(await res.text()), fetchedAt: new Date().toISOString() };
  });
}

export function searchServices(from: string, to: string, date: string): Promise<SearchResult> {
  return cached(`services:${from}:${to}:${date}`, SERVICES, () => loadServices(from, to, date));
}

export function getTimetable(from: string, to: string, date: string): Promise<SearchResult> {
  return cached(`timetable:${from}:${to}:${date}`, TIMETABLE, () => loadServices(from, to, date));
}

export function getSeats(q: SeatQuery, boardId?: string, dropId?: string, wantedConcession?: string): Promise<SeatResponse> {
  return parsed(async () => {
    const boardRes = await request(boardingUrl(q));
    const cookie = boardRes.headers.getSetCookie().map((c) => c.split(";", 1)[0]).join("; ");
    const info = parseBoarding(await boardRes.text());
    if (info.perPassengerConcession || !info.standardConcessionId) {
      throw new HrtcError("unsupported", "This bus uses a fare type that can only be booked on HRTC.");
    }
    const board = info.boarding.find((s) => s.id === boardId) ?? info.boarding[0]!;
    const drop = info.dropping.find((s) => s.id === dropId) ?? info.dropping[0]!;
    const concessionId = info.concessions.find((c) => c.id === wantedConcession)?.id ?? info.standardConcessionId;
    const params = new URLSearchParams({
      ajaxAction: "fw", endPlaceId: q.to, startPlaceId: q.from,
      onwardBoardId: board.id, onwardDroppingId: drop.id, searchType: "0",
      serviceCategoryId: q.categoryId, serviceId: q.serviceId,
      txtJourneyDate: toHrtcDate(q.date), txtReturnJourneyDate: "",
      srvcTypeCatgId: "", singleLady: "", concessionId,
    });
    const res = await request(`${HRTC_BASE}/ajax/forward/layout/view.do?${params}`, {
      method: "POST", headers: { cookie },
    });
    return {
      boarding: info.boarding, dropping: info.dropping,
      boardId: board.id, dropId: drop.id,
      concessions: info.concessions, concessionId,
      layout: parseLayout(await res.text()),
    };
  });
}

async function submit({ action, fields }: HrtcForm): Promise<string> {
  return (await request(action, { method: "POST", body: new URLSearchParams(fields) })).text();
}

export async function findTicket(ticket: string, mobile: string): Promise<TicketLookup> {
  return parseTicket(await submit(ticketForm(ticket, mobile)));
}

export function getServiceStatus(q: ServiceStatusQuery): Promise<ServiceStatusLookup> {
  const load = () => parsed(async () => parseServiceStatus(await submit(serviceStatusForm(q))));
  return q.by === "service" ? cached(`bus-status:${q.service.toUpperCase()}:${q.date}`, BUS_STATUS, load) : load();
}
