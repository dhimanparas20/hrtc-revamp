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
import { HRTC_BASE, HRTC_CHECK, HRTC_HOME, boardingFields } from "./urls";

export type HrtcErrorCode = "timeout" | "unavailable" | "changed" | "unsupported" | "blocked";

export const BLOCKED_MESSAGE = "HRTC is not letting other websites load its data right now. Please use HRTC's own website.";

export class HrtcError extends Error {
  constructor(readonly code: HrtcErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "HrtcError";
  }
}

/** When both are set, HRTC pages are read through the browser fetcher service,
 * because HRTC refuses plain server requests (24 December 2026). Ticket
 * lookups stay on this server either way: they carry a ticket number and a
 * mobile number, which must not pass through any other machine. */
const FETCHER_URL = process.env.FETCHER_URL?.trim() ?? "";
const FETCHER_SECRET = process.env.FETCHER_SECRET?.trim() ?? "";
export const viaFetcher = () => Boolean(FETCHER_URL && FETCHER_SECRET);

interface ViaReply { status: number; body: string; ctx?: string }

async function via(page: HrtcPage, url: string, init: { method?: string; body?: string | URLSearchParams; ctx?: string } = {}): Promise<ViaReply> {
  const start = performance.now();
  const log = (result: Parameters<typeof logHrtc>[1]) => logHrtc(page, result, performance.now() - start);
  const body = typeof init.body === "string" ? init.body : init.body?.toString();
  let res: Response;
  try {
    res = await fetch(`${FETCHER_URL.replace(/\/+$/, "")}/fetch`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${FETCHER_SECRET}` },
      body: JSON.stringify({ url, method: init.method ?? "GET", body, ctx: init.ctx }),
      signal: AbortSignal.timeout(TIMEOUT_MS * 2),
    });
  } catch (cause) {
    const timedOut = cause instanceof Error && cause.name === "TimeoutError";
    log(timedOut ? "timeout" : "unavailable");
    throw new HrtcError(timedOut ? "timeout" : "unavailable", timedOut ? "HRTC took too long to respond." : "HRTC could not be reached.", { cause });
  }
  if (!res.ok) {
    // The fetcher's own failure, not HRTC's answer.
    const err = await res.json().catch(() => null) as { error?: string } | null;
    const message = err?.error ?? "";
    log(message.includes("timeout") ? "timeout" : "unavailable");
    if (message.includes("blocked")) throw new HrtcError("blocked", BLOCKED_MESSAGE);
    if (message.includes("timeout")) throw new HrtcError("timeout", "HRTC took too long to respond.");
    throw new HrtcError("unavailable", "HRTC could not be reached.");
  }
  const reply = await res.json().catch(() => null) as (ViaReply & { blocked?: boolean }) | null;
  // The fetcher runs a real browser, so a block reported here is HRTC's own page.
  const blocked = !reply || reply.blocked === true || reply.status === 403 || (reply.body ?? "").includes(HRTC_CHECK);
  log(blocked ? "unavailable" : "ok");
  if (!reply) throw new HrtcError("unavailable", "HRTC could not be reached.");
  if (blocked) throw new HrtcError("blocked", BLOCKED_MESSAGE);
  return reply;
}

/** Fields HRTC's own pages add to every booking-flow form post. The stamp is
 * made fresh on each call, the same way the site's script does it. */
function stamps(): Record<string, string> {
  const now = String(Date.now());
  return { parameter1: now, parameter2: "", actionType: "bookTickets", X: now };
}

/** A page from HRTC, through whichever route is active. */
async function pageText(page: HrtcPage, url: string, init: { method?: string; body?: string | URLSearchParams; headers?: Record<string, string> } = {}): Promise<string> {
  if (viaFetcher()) return (await via(page, url, init)).body;
  return (await request(page, url, init)).text();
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
    parsed("origins", async () => parseOrigins(await pageText("origins", HRTC_HOME))));
}

export function getDestinations(originId: string): Promise<Place[]> {
  return cached(`destinations:${originId}`, DESTINATIONS, () =>
    parsed("destinations", async () => {
      const data: unknown = JSON.parse(await pageText("destinations", `${HRTC_BASE}/ajax/endPlaces/load.do?startPlaceId=${originId}`));
      return Array.isArray(data) ? normalisePlaces(data) : [];
    }));
}

export async function loadServices(from: string, to: string, date: string): Promise<SearchResult> {
  return parsed("services", async () => {
    // HRTC reads the search as a form body with a fresh stamp, exactly the way
    // its own pages send it; the params no longer travel in the URL.
    const body = new URLSearchParams({
      txtJourneyDate: toHrtcDate(date), startPlaceId: from, endPlaceId: to,
      ajaxAction: "fw", singleLady: "", qryType: "0", ...stamps(),
    });
    const html = await pageText("services", `${HRTC_BASE}/forward/booking/avail/services.do`, { method: "POST", body });
    return { ...parseServices(html), fetchedAt: new Date().toISOString() };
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
  // Through the fetcher both calls run in one browser context, whose id links
  // them; directly, the boarding page's session cookie does that job.
  return parsed("layout", async () => {
    // The boarding fields go as a form body with a fresh stamp, as on HRTC's own pages.
    const boardBody = new URLSearchParams({ ...boardingFields(q), ...stamps() });
    const boardUrl = `${HRTC_BASE}/ajax/forward/layout/boardPoints.do`;
    let boardHtml: string;
    let cookie = "";
    let boardCtx: string | undefined;
    if (viaFetcher()) {
      const r = await via("boarding", boardUrl, { method: "POST", body: boardBody });
      boardHtml = r.body;
      boardCtx = r.ctx;
    } else {
      const res = await request("boarding", boardUrl, { method: "POST", body: boardBody });
      cookie = res.headers.getSetCookie().map((c) => c.split(";", 1)[0]).join("; ");
      boardHtml = await res.text();
    }
    const info = await parsed("boarding", async () => parseBoarding(boardHtml));
    if (info.perPassengerConcession || !info.standardConcessionId) {
      throw new HrtcError("unsupported", "This bus uses a fare type that can only be booked on HRTC.");
    }
    const board = info.boarding.find((s) => s.id === boardId) ?? info.boarding[0]!;
    const drop = info.dropping.find((s) => s.id === dropId) ?? info.dropping[0]!;
    const concessionId = info.concessions.find((c) => c.id === wantedConcession)?.id ?? info.standardConcessionId;
    const viewBody = new URLSearchParams({
      ajaxAction: "fw", endPlaceId: q.to, startPlaceId: q.from,
      onwardBoardId: board.id, onwardDroppingId: drop.id, searchType: "0",
      serviceCategoryId: q.categoryId, serviceId: q.serviceId,
      txtJourneyDate: toHrtcDate(q.date), txtReturnJourneyDate: "",
      srvcTypeCatgId: "", singleLady: "", concessionId, ...stamps(),
    });
    const viewUrl = `${HRTC_BASE}/ajax/forward/layout/view.do`;
    const layoutHtml = boardCtx !== undefined
      ? (await via("layout", viewUrl, { method: "POST", body: viewBody, ctx: boardCtx })).body
      : await (await request("layout", viewUrl, { method: "POST", body: viewBody, headers: { cookie } })).text();
    return {
      boarding: info.boarding, dropping: info.dropping,
      boardId: board.id, dropId: drop.id,
      concessions: info.concessions, concessionId,
      layout: parseLayout(layoutHtml),
    };
  });
}

async function submit(page: HrtcPage, { action, fields }: HrtcForm): Promise<string> {
  return pageText(page, action, { method: "POST", body: new URLSearchParams(fields).toString() });
}

export async function findTicket(ticket: string, mobile: string): Promise<TicketLookup> {
  const form = ticketForm(ticket, mobile);
  // Direct on purpose: a ticket number and a mobile number are personal data
  // and must not pass through the fetcher or any other server (rules 2 and 3).
  const html = await (await request("ticket", form.action, { method: "POST", body: new URLSearchParams(form.fields) })).text();
  const found = parseTicket(html);
  if (found.status === "unreadable") logParseFailure("ticket", "Ticket page not recognised");
  return found;
}

export function getServiceStatus(q: ServiceStatusQuery): Promise<ServiceStatusLookup> {
  const load = () => parsed("status", async () => parseServiceStatus(await submit("status", serviceStatusForm(q))));
  return q.by === "service" ? cached(`bus-status:${q.service.toUpperCase()}:${q.date}`, BUS_STATUS, load) : load();
}
