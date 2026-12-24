import "server-only";
import { toHrtcDate } from "../dates";
import { cached, type CachePolicy } from "../cache";
import {
  HrtcParseError, normalisePlaces, parseBoarding, parseLayout, parseOrigins, parseServices,
} from "./parsers";
import { parseServiceStatus, parseTicket } from "./ticket-parsers";
import { serviceStatusForm, ticketForm, type HrtcForm, type ServiceStatusQuery } from "./ticket-forms";
import type { Place, SearchResult, SeatQuery, SeatResponse, ServiceStatusLookup, TicketLookup } from "./types";
import { logHrtc, logParseFailure, type HrtcPage } from "./health-log";
import { HRTC_BASE, HRTC_CHECK, HRTC_HOME, boardingUrl } from "./urls";

export type HrtcErrorCode = "timeout" | "unavailable" | "changed" | "unsupported" | "blocked";

export const BLOCKED_MESSAGE = "HRTC is not letting other websites load its data right now. Please use HRTC's own website.";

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
// They carry their own "Read from HRTC on" date, so they can keep serving an
// old labelled timetable for days while HRTC blocks other websites.
const TIMETABLE: CachePolicy = { freshMs: 6 * HOUR, staleMs: 7 * DAY };
const BUS_STATUS: CachePolicy = { freshMs: MINUTE, staleMs: 0 };

async function request(page: HrtcPage, url: string, init: RequestInit = {}): Promise<Response> {
  const start = performance.now();
  const log = (result: Parameters<typeof logHrtc>[1]) => logHrtc(page, result, performance.now() - start);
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
      log("timeout");
      throw new HrtcError("timeout", "HRTC took too long to respond.", { cause });
    }
    log("unavailable");
    throw new HrtcError("unavailable", "HRTC could not be reached.", { cause });
  }
  // HRTC refuses with 403, or answers 200 with a script a browser has to run first. Neither is worked around.
  const blocked = res.status === 403 || (res.ok && res.headers.get("content-type")?.includes("html") === true && (await res.clone().text()).includes(HRTC_CHECK));
  log(res.ok && !blocked ? "ok" : "unavailable");
  if (blocked) throw new HrtcError("blocked", BLOCKED_MESSAGE);
  if (!res.ok) throw new HrtcError("unavailable", `HRTC responded with status ${res.status}.`);
  return res;
}

async function parsed<T>(page: HrtcPage, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (cause) {
    if (cause instanceof HrtcParseError || cause instanceof SyntaxError) {
      logParseFailure(page, cause instanceof HrtcParseError ? cause.message : "Not valid JSON");
      throw new HrtcError("changed", "HRTC returned a page this app does not recognise.", { cause });
    }
    throw cause;
  }
}

export function getOrigins(): Promise<Place[]> {
  return cached("origins", ORIGINS, () =>
    parsed("origins", async () => parseOrigins(await (await request("origins", HRTC_HOME)).text())));
}

export function getDestinations(originId: string): Promise<Place[]> {
  return cached(`destinations:${originId}`, DESTINATIONS, () =>
    parsed("destinations", async () => {
      const res = await request("destinations", `${HRTC_BASE}/ajax/endPlaces/load.do?startPlaceId=${originId}`);
      const data: unknown = JSON.parse(await res.text());
      return Array.isArray(data) ? normalisePlaces(data) : [];
    }));
}

export async function loadServices(from: string, to: string, date: string): Promise<SearchResult> {
  return parsed("services", async () => {
    const params = new URLSearchParams({
      txtJourneyDate: toHrtcDate(date), startPlaceId: from, endPlaceId: to,
      ajaxAction: "fw", singleLady: "", qryType: "0",
    });
    const res = await request("services", `${HRTC_BASE}/forward/booking/avail/services.do?${params}`, { method: "POST" });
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
  // Boarding points first, then the seat map. Each is logged under its own name.
  return parsed("layout", async () => {
    const boardRes = await request("boarding", boardingUrl(q));
    const cookie = boardRes.headers.getSetCookie().map((c) => c.split(";", 1)[0]).join("; ");
    const boardHtml = await boardRes.text();
    const info = await parsed("boarding", async () => parseBoarding(boardHtml));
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
    const res = await request("layout", `${HRTC_BASE}/ajax/forward/layout/view.do?${params}`, {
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

async function submit(page: HrtcPage, { action, fields }: HrtcForm): Promise<string> {
  return (await request(page, action, { method: "POST", body: new URLSearchParams(fields) })).text();
}

export async function findTicket(ticket: string, mobile: string): Promise<TicketLookup> {
  const found = parseTicket(await submit("ticket", ticketForm(ticket, mobile)));
  if (found.status === "unreadable") logParseFailure("ticket", "Ticket page not recognised");
  return found;
}

export function getServiceStatus(q: ServiceStatusQuery): Promise<ServiceStatusLookup> {
  const load = () => parsed("status", async () => parseServiceStatus(await submit("status", serviceStatusForm(q))));
  return q.by === "service" ? cached(`bus-status:${q.service.toUpperCase()}:${q.date}`, BUS_STATUS, load) : load();
}
