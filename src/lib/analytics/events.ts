import { z } from "zod";
import { isIsoDate } from "../dates";
import { ROUTES } from "../routes";

export const EVENTS = {
  view: "Opened a page",
  search: "Searched buses",
  map: "Opened a route map",
  seats: "Opened seats",
  passengers: "Entered passenger details",
  summary: "Reviewed booking",
  pay: "Clicked Pay on HRTC",
  handoff: "HRTC tab",
  ticket: "Looked up a ticket",
  payment: "Checked a payment on HRTC",
  bus_status: "Checked bus status",
  cancel: "Opened cancellation on HRTC",
  alerts: "Opened alerts",
  report: "Reported an issue",
  feedback: "Sent feedback",
  share: "Shared a bus on WhatsApp",
} as const;
export type EventName = keyof typeof EVENTS;
const names = Object.keys(EVENTS) as [EventName, ...EventName[]];

/** Counted once per visit. HRTC does not tell us whether a payment went through. */
export const FUNNEL = [
  ["view", "Visited"], ["search", "Searched"], ["seats", "Opened seats"],
  ["passengers", "Picked a seat"], ["summary", "Reviewed booking"], ["pay", "Went to HRTC to pay"],
] as const satisfies [EventName, string][];

export const PATHS = ["/", "/search", "/ticket", "/cancel", "/alerts", "/privacy", "/feedback", "/payment-help", "/uptime", "/buses", ...ROUTES.map((r) => `/buses/${r.slug}`)];

const id = z.string().regex(/^\d{1,20}$/);

/**
 * Everything the browser may send. Strict and without free text, so a name,
 * mobile number, email or ticket number can never be recorded by mistake.
 */
export const eventSchema = z.strictObject({
  v: z.uuid(),
  s: z.uuid(),
  e: z.enum(names),
  path: z.string().max(200).optional(),
  from: id.optional(),
  to: id.optional(),
  date: z.string().refine(isIsoDate).optional(),
  n: z.number().int().min(0).max(1000).optional(),
  bus: z.string().regex(/^[\w /().+&-]{1,40}$/).optional(),
  dep: z.string().regex(/^\d{1,2}:\d{2}$/).optional(),
  outcome: z.enum(["ok", "empty", "error", "found", "rejected", "unreadable", "sent", "blocked", "closed", "timeout"]).optional(),
  ref: z.string().regex(/^[a-z0-9.-]{1,80}$/).optional(),
  utm: z.string().regex(/^[\w.-]{1,40}$/).optional(),
  screen: z.string().regex(/^\d{2,5}x\d{2,5}$/).optional(),
  lang: z.string().regex(/^[A-Za-z0-9-]{2,20}$/).optional(),
  tz: z.string().regex(/^[\w/+-]{2,40}$/).optional(),
  net: z.enum(["slow-2g", "2g", "3g", "4g"]).optional(),
});
export type TrackedEvent = z.infer<typeof eventSchema>;

/** As stored in the activity lists. */
export interface Activity {
  t: number;
  v: string;
  e: EventName;
  path?: string;
  route?: string;
  date?: string;
  n?: number;
  bus?: string;
  dep?: string;
  outcome?: TrackedEvent["outcome"];
  /** Only in a visitor's own timeline, never in the shared feed. */
  ip?: string;
}
