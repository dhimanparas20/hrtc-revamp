import { isIsoDate, toHrtcDate } from "../dates";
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
export const REFERENCE_PATTERN = /^[0-9A-Za-z][0-9A-Za-z:.\-_]{3,39}$/;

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

export type PaymentQuery =
  | { by: "reference"; reference: string }
  | { by: "mobile"; mobile: string; date: string }
  | { by: "email"; email: string; date: string };

/** HRTC sends a one-time code after this form, so it is always opened on HRTC. */
export function paymentStatusForm(q: PaymentQuery): HrtcForm {
  const flag = (on: boolean) => (on ? "1" : "0");
  return {
    action: `${HRTC_BASE}/trxn/status/generate/otp.do`,
    fields: [
      ["isTranxSuccess", "0"],
      ["bankRefNo", q.by === "reference" ? q.reference.toUpperCase() : "0"],
      ["mobileNo", q.by === "mobile" ? q.mobile : "0"],
      ["email", q.by === "email" ? q.email : "0"],
      ["tranxDate", q.by !== "reference" && isIsoDate(q.date) ? toHrtcDate(q.date) : "0"],
      ["otpType", "3"],
      ["txnSearchObr", flag(q.by === "reference")],
      ["txnSearchMob", flag(q.by === "mobile")],
      ["txnSearchEmail", flag(q.by === "email")],
    ],
  };
}

export function cancelForm(ticket: string, mobile: string): HrtcForm {
  return {
    action: `${HRTC_BASE}/booking/generate/otp.do?otpType=2`,
    fields: [
      ["contextPath", "/oprs-web"], ["currentIndex", ""], ["ajaxAction", "search"],
      ["startIndex", "0"], ["next20Page", "0"], ["sortId", ""], ["sortOrder", "ASC"],
      ["id", ""], ["pnrPrefixWithTktNo", ticket.toUpperCase()], ["mobileNo", mobile],
    ],
  };
}
