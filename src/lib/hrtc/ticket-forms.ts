import { toHrtcDate } from "../dates";
import { HRTC_BASE } from "./urls";

export type Fields = [string, string][];

export interface HrtcForm {
  action: string;
  fields: Fields;
}

export const TICKET_PATTERN = /^[A-Za-z0-9-]{4,25}$/;
export const MOBILE_PATTERN = /^[6-9]\d{9}$/;
export const EMAIL_PATTERN = /^[\w.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,4}$/;
export const SERVICE_PATTERN = /^[A-Za-z0-9-]{1,20}$/;

export function ticketForm(ticket: string, mobile: string): HrtcForm {
  return {
    action: `${HRTC_BASE}/tickets/status.do?isTranxSuccess=1&pnrSearch=1`,
    fields: [["id", ""], ["pnrPrefixWithTktNo", ticket.toUpperCase()], ["mobileNo", mobile]],
  };
}

export type ServiceStatusQuery = { by: "ticket"; ticket: string } | { by: "service"; service: string; date: string };

export function serviceStatusForm(q: ServiceStatusQuery): HrtcForm {
  const byTicket = q.by === "ticket";
  return {
    action: `${HRTC_BASE}/tickets/status/serviceDetails.do`,
    fields: [
      ["pnrPrefixWithTktNo", byTicket ? q.ticket.toUpperCase() : "0"],
      ["serviceCode", byTicket ? "0" : q.service.toUpperCase()],
      ["txtDepartureDate", byTicket ? "" : toHrtcDate(q.date)],
      ["srvcSearchPnr", byTicket ? "1" : "0"],
      ["srvcSearchSrv", byTicket ? "0" : "1"],
    ],
  };
}
