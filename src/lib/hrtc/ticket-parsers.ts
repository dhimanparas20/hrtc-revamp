import * as cheerio from "cheerio/slim";
import { HrtcParseError } from "./parsers";
import type { ServiceStatusLookup, TicketLeg, TicketLookup } from "./types";

const clean = (s: string) => s.replace(/[\s\u00a0]+/g, " ").trim();
const label = (s: string) => clean(s).replace(/\s*[:.]+$/, "");

function rejection($: cheerio.CheerioAPI): string | null {
  return clean($("#errorMsg").first().text()) || null;
}

/** HRTC mixes three table styles in one ticket: headings above values, "label value" pairs, and "Label : value" cells. */
function readRows($: cheerio.CheerioAPI, root: Parameters<cheerio.CheerioAPI>[0]): TicketLeg {
  const details: [string, string][] = [];
  const passengers: TicketLeg["passengers"] = [];
  const add = (name: string, value: string) => {
    if (label(name) && clean(value)) details.push([label(name), clean(value)]);
  };
  let headings: string[] | null = null;
  let inPassengers = false;

  // Only innermost rows hold data. The row with the h2 is the title.
  $(root).find("tr").filter((_, tr) => $(tr).find("tr, h2").length === 0).each((_, tr) => {
    const cells = $(tr).children("td").toArray().map((td) => {
      const cell = $(td);
      return { text: clean(cell.text()), value: clean(cell.find(".tktBoldTxt").text()), hasInner: cell.find(".tktBoldTxt").length > 0, bold: cell.hasClass("tktBoldTxt"), heading: cell.hasClass("formlabel") };
    });
    if ($(tr).hasClass("headerRow")) {
      inPassengers = cells.some((c) => /passenger name/i.test(c.text));
      headings = cells.map((c) => c.text.toLowerCase());
      return;
    }
    if (inPassengers && headings && cells.length === headings.length) {
      const at = (pattern: RegExp) => cells[headings!.findIndex((h) => pattern.test(h))]?.text ?? "";
      passengers.push({ seat: at(/seat/), name: at(/name/), age: at(/age/), gender: at(/gender/) });
      return;
    }
    inPassengers = false;

    if (cells.some((c) => c.hasInner)) {
      for (const c of cells) {
        if (c.hasInner) add(c.value ? c.text.slice(0, c.text.lastIndexOf(c.value)) : "", c.value);
      }
      headings = null;
    } else if (cells.length > 1 && cells.every((c) => c.heading && !c.bold)) {
      headings = cells.map((c) => c.text);
    } else if (headings && cells.every((c) => c.bold)) {
      cells.forEach((c, i) => add(headings![i] ?? "", c.text));
      headings = null;
    } else {
      headings = null;
      for (let i = 0; i + 1 < cells.length; i += 2) add(cells[i]!.text, cells[i + 1]!.text);
    }
  });
  return { title: "", details, passengers };
}

export function parseTicket(html: string): TicketLookup {
  const $ = cheerio.load(html);
  const legs = $("[id^=TktPrintDivID]").toArray().map((el): TicketLeg => ({
    ...readRows($, el),
    title: clean($(el).find("h2").first().text()) || "Ticket",
  }));
  // A partial ticket would mislead, so anything short of one is handed to HRTC.
  const complete = legs.length > 0 && legs.every((leg) => {
    const has = (pattern: RegExp) => leg.details.some(([name]) => pattern.test(name));
    return has(/^source/i) && has(/^destination/i) && has(/journey date/i) && leg.passengers.length > 0;
  });
  if (complete) return { status: "found", legs };
  const message = rejection($);
  return message ? { status: "rejected", message } : { status: "unreadable" };
}

export function parseServiceStatus(html: string): ServiceStatusLookup {
  const $ = cheerio.load(html);
  const message = rejection($);
  if (message) return { status: "rejected", message };
  const table = $("table.printborderTd").first();
  const details = table.length ? readRows($, table).details : [];
  if (!details.some(([name]) => /service status/i.test(name))) throw new HrtcParseError("Service status not found");
  return { status: "found", details };
}
