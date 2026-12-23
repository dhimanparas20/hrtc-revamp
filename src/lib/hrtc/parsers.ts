import { load } from "./html";
import type {
  BoardingInfo, BusKind, BusService, Place, Seat, SeatLayout, SeatStatus, StopOption,
} from "./types";

export class HrtcParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HrtcParseError";
  }
}

const clean = (s: string | undefined | null) => (s ?? "").replace(/\s+/g, " ").trim();
const quoted = (s: string) => [...s.matchAll(/'([^']*)'/g)].map((m) => m[1] ?? "");
const toNumber = (s: string | undefined | null) => {
  const n = Number(clean(s).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** HRTC lists some stops twice under different ids, so repeats get a suffix. */
export function normalisePlaces(raw: { id: string; value: string }[]): Place[] {
  const seenIds = new Set<string>();
  const counts = new Map<string, number>();
  const places: Place[] = [];
  for (const item of raw) {
    const name = clean(item.value);
    if (!name || !/^\d+$/.test(item.id) || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    places.push({ id: item.id, name: count > 1 ? `${name} (${count})` : name });
  }
  return places.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

export function parseOrigins(html: string): Place[] {
  const start = html.indexOf("var jsondata");
  const end = html.indexOf("]", start);
  if (start < 0 || end < 0) throw new HrtcParseError("Origin list not found");
  const raw = [...html.slice(start, end).matchAll(/"id"\s*:\s*"(\d+)"\s*,\s*"value"\s*:\s*"([^"]*)"/g)]
    .map((m) => ({ id: m[1]!, value: m[2]! }));
  if (raw.length === 0) throw new HrtcParseError("Origin list is empty");
  return normalisePlaces(raw);
}

function busKind(code: string, type: string): BusKind {
  if (/electric/i.test(type)) return "electric";
  if (code === "202") return "ac";
  if (code === "201") return "non-ac";
  if (code === "205") return "sleeper";
  return "other";
}

export function parseServices(html: string): { services: BusService[]; notice: string | null } {
  const page = load(html);
  // Every genuine result page has this grid, even with no buses in it.
  const notice = clean(page.text()).match(/Advance reservation is allowed[^.]*\./i)?.[0] ?? null;
  if (page.find("#ForwardResults").length === 0 && !notice && !/ACTIVEFILTERS/.test(html)) {
    throw new HrtcParseError("Service list not recognised");
  }

  const services = page.find(".rSetForward").toArray().map((row): BusService => {
    const args = quoted(row.find("[name=SrvcSelectBtnForward]").attr("onclick") ?? "");
    const trackId = row.find("a.srvceNO").attr("onclick")?.match(/'(\d{6,})'/)?.[1];
    const serviceId = args[1] ?? trackId;
    const departure = clean(row.find(".StrtTm").first().text());
    if (!serviceId || !departure) throw new HrtcParseError("Service row not recognised");

    const typeEl = row.find(".bustype").first();
    const depot = clean(typeEl.find("p").text()).replace(/^Depot:\s*/i, "");
    typeEl.find("p").remove();
    const busType = clean(typeEl.text());
    const duration = clean(row.find(".col2").text()).match(/Duration:\s*(\d+):(\d+)/i);

    return {
      serviceId,
      booking: args.length >= 9
        ? { routeId: args[0]!, categoryId: args[2]!, arrivalDay: toNumber(args[8]) }
        : null,
      number: clean(row.find("a.srvceNO").text()),
      busType,
      kind: busKind(row.attr("bt") ?? "", busType),
      depot,
      origin: clean(row.find(".col3-left").text()),
      destination: clean(row.find(".col3-right").text()),
      via: clean(row.find(".viaTxt").text()).replace(/^Via:\s*/i, "").replace(/[_]+/g, " · "),
      departure,
      arrival: clean(row.find(".ArvTm").first().text()),
      durationMinutes: duration ? Number(duration[1]) * 60 + Number(duration[2]) : null,
      seats: toNumber(row.attr("stcount") ?? row.find(".availCs").attr("availcs")),
      fare: toNumber(row.find(".TickRate").attr("tickrate")),
    };
  });
  return { services, notice };
}

export function parseBoarding(html: string): BoardingInfo {
  const page = load(html);
  const stops = (selector: string): StopOption[] =>
    page.find(`${selector} option`).toArray().flatMap((el) => {
      const id = el.attr("value") ?? "";
      const text = clean(el.text());
      const match = text.match(/^(.*?)\s*-\s*(\d{1,2}:\d{2})$/);
      return /^\d+$/.test(id) ? [{ id, name: match?.[1] ?? text, time: match?.[2] ?? "" }] : [];
    });
  const boarding = stops("#ForwardBoardId");
  const dropping = stops("#ForwardDroppingId");
  if (!boarding.length || !dropping.length) throw new HrtcParseError("Boarding points not found");
  // Other concessions have rules of their own, such as women only, so they are left to HRTC.
  const concessions = page.find("#concessionId option").toArray()
    .map((el) => ({ id: el.attr("value") ?? "", name: clean(el.text()) }))
    .filter((c) => /^\d+$/.test(c.id) && /^(no discount|smart card|samman card)$/i.test(c.name))
    .sort((a, b) => Number(/no discount/i.test(b.name)) - Number(/no discount/i.test(a.name)));
  const standard = concessions.find((c) => /no discount/i.test(c.name));
  return {
    boarding,
    dropping,
    standardConcessionId: standard?.id ?? null,
    concessions,
    perPassengerConcession: page.find("#paxConcessionAllowed").attr("value") === "true",
  };
}

const FORM_FIELDS = [
  "rows", "columns", "dividerRow", "numberOfLevels", "serviceCategoryId", "serviceTypeId",
  "sldyAllowedForward", "forwardAdultFare", "forwardChildFare", "fwTollsPrice", "srtFee",
  "bankTxnAmount", "adultLevyFare", "childLevyFare", "maxPassengerAllowed", "concNoPassengers",
  "minConcAge", "concApplyToChild", "concessionPercent", "concPriceForward", "srvcConcPax",
] as const;

function seatStatus(className: string, clickable: boolean): SeatStatus {
  if (clickable) return "available";
  if (/ladies/i.test(className)) return "ladies";
  if (/conductor/i.test(className)) return "conductor";
  if (/blocked/i.test(className)) return "blocked";
  return "booked";
}

export function parseLayout(html: string): SeatLayout {
  const page = load(html);
  const field = (name: string) => page.find(`input[name="${name}"]`).first().attr("value") ?? "";
  const rows = toNumber(field("rows"));
  const columns = toNumber(field("columns"));
  if (!rows || !columns) throw new HrtcParseError("Seat layout not found");

  let wholeVehicle = false;
  const seats = page.find("td[id]").toArray().flatMap((el): Seat[] => {
    const id = el.attr("id") ?? "";
    const className = el.attr("class") ?? "";
    const index = Number(id.match(/^Forward(\d+)$/)?.[1]);
    if (!index || !/(seat|blocked)class/i.test(className)) return [];
    const args = quoted(el.attr("onclick") ?? "");
    const clickable = args.length >= 5;
    // HRTC books these vehicles as a whole instead of seat by seat.
    if (clickable && args[5] && args[5] === field("serviceTypeId")) wholeVehicle = true;
    const title = args[4] ?? "";
    const cell = (index - 1) % (rows * columns);
    return [{
      key: id,
      number: clickable ? args[1]! : null,
      status: seatStatus(className, clickable),
      fare: Number(title.match(/Fare:\s*(\d+(?:\.\d+)?)/i)?.[1]) || null,
      position: /\(W/.test(title) ? "window" : /\(A/.test(title) ? "aisle" : null,
      level: Math.floor((index - 1) / (rows * columns)),
      row: Math.floor(cell / columns),
      column: cell % columns,
    }];
  });
  if (!seats.length) throw new HrtcParseError("Seat layout has no seats");

  return {
    rows,
    columns,
    levels: Math.max(...seats.map((s) => s.level)) + 1,
    seats,
    maxPassengers: Math.max(1, toNumber(page.find("input[name=maxPassengerAllowed]").last().attr("value")) || 6),
    cancellationNote: clean(page.find(".dynFrTxtCs").first().text()) || null,
    concessionPercent: toNumber(field("concessionPercent")) || 0,
    cardRequired: page.find("input[name^=cardNumber]").length > 0 || page.find("input[id^=passCardRequired]").attr("value") === "Y",
    supported: !wholeVehicle,
    formFields: Object.fromEntries(FORM_FIELDS.map((name) => [name, field(name)])),
  };
}
