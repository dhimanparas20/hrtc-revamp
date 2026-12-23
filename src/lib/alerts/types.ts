import { indiaLocal, parseIndiaLocal } from "../dates";
import { ANY_EMAIL } from "../feedback/types";
import { MOBILE_PATTERN } from "../hrtc/ticket-forms";
import type { Place } from "../hrtc/types";

const DAY_H = 24;

/** `hours` is how long a report stays public. `review` ones need approval, as they can accuse someone. */
export const CATEGORIES = {
  delay: { label: "Bus delayed", emoji: "⏰", hours: 12, review: false },
  breakdown: { label: "Breakdown", emoji: "🔧", hours: 12, review: false },
  accident: { label: "Accident", emoji: "🚑", hours: DAY_H, review: false },
  roadblock: { label: "Road block or landslide", emoji: "⛰️", hours: 3 * DAY_H, review: false },
  lost_found: { label: "Lost and found", emoji: "🎒", hours: 30 * DAY_H, review: false },
  behaviour: { label: "Bad behaviour", emoji: "😠", hours: 7 * DAY_H, review: true },
  other: { label: "Other", emoji: "💬", hours: 3 * DAY_H, review: true },
} as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const LEVELS = {
  info: { label: "Information", emoji: "📢" },
  warning: { label: "Warning", emoji: "⚠️" },
  urgent: { label: "Urgent", emoji: "🚨" },
} as const;
export type Level = keyof typeof LEVELS;

export type Kind = "lost" | "found";

interface Located { from?: Place; to?: Place }

export interface Update extends Located {
  id: string;
  t: number;
  level: Level;
  title: string;
  text: string;
  /** Shown to people who use the site in Hindi. English is used when empty. */
  titleHi?: string;
  textHi?: string;
  expires: number | null;
}

export interface Report extends Located {
  id: string;
  t: number;
  category: Category;
  kind?: Kind;
  bus?: string;
  place?: string;
  /** When it happened. */
  when: number;
  text: string;
  expires: number;
  verified: boolean;
  confirms: number;
}

export interface Feed { updates: Update[]; reports: Report[]; reporting: boolean; /** Set by the admin while HRTC is down. */ paused?: { since: number } | null }

export const reportEmoji = (r: Pick<Report, "category" | "kind">) => (r.kind === "lost" ? "🔍" : CATEGORIES[r.category].emoji);

/** What the form sends. */
export interface ReportInput {
  category: Category | "";
  kind: Kind | "";
  bus: string;
  from: string;
  to: string;
  place: string;
  when: string;
  text: string;
  contact: string;
}

export const LIMITS = { bus: 20, place: 60, textMin: 10, text: 500, contact: 100 } as const;

const PRIVATE_DETAILS = /(?:\p{Nd}[\s().-]*){10}|[^\s@]+@[^\s@]+\.[^\s@]+|https?:|www\.|\b[\w-]+\.(?:com|in|net|org|me|ly|xyz)\b/iu;
export const hasPrivateDetails = (value: string) => PRIVATE_DETAILS.test(value);

export const isContact = (value: string) => MOBILE_PATTERN.test(value.replace(/^(\+91|0)/, "").replace(/[\s-]/g, "")) || ANY_EMAIL.test(value);

/** Runs in the form and again on the server. */
export function checkReport(r: ReportInput, now = Date.now()): Partial<Record<keyof ReportInput, string>> {
  const errors: Partial<Record<keyof ReportInput, string>> = {};
  const lostFound = r.category === "lost_found";
  if (!r.category) errors.category = "Choose what happened";
  if (lostFound && !r.kind) errors.kind = "Choose lost or found";
  if (r.bus && !/^[A-Za-z0-9 -]{1,20}$/.test(r.bus)) errors.bus = "Use letters and numbers only";
  if (!r.bus && !r.from && !r.to && !r.place.trim()) errors.bus = "Give a bus, a route or a place";
  if (r.from && r.from === r.to) errors.to = "Choose a different stop";
  if (hasPrivateDetails(r.bus)) errors.bus = "Enter a bus or service number";
  if (hasPrivateDetails(r.place)) errors.place = "Remove phone numbers, emails and links";
  const when = parseIndiaLocal(r.when);
  const oldest = now - (lostFound ? 30 : 7) * 86_400_000;
  if (when === null) errors.when = "Enter the date and time";
  else if (when > now + 10 * 60_000) errors.when = "This time is in the future";
  else if (when < oldest) errors.when = `Choose a time in the last ${lostFound ? 30 : 7} days`;
  const text = r.text.trim();
  if (text.length < LIMITS.textMin) errors.text = "Describe it in at least 10 characters";
  else if (hasPrivateDetails(text)) errors.text = "Remove phone numbers, emails and links. Everyone can read this.";
  if (lostFound && !isContact(r.contact)) errors.contact = "Enter a mobile number or email";
  return errors;
}

export const emptyReport = (now = Date.now()): ReportInput =>
  ({ category: "", kind: "", bus: "", from: "", to: "", place: "", when: indiaLocal(now), text: "", contact: "" });

/** Whether an alert is about this journey, in either direction. */
export function matchesRoute(item: Located & { bus?: string }, from: string, to: string, busNumbers: string[]): boolean {
  const ends = [from, to];
  const stops = [item.from?.id, item.to?.id].filter((id): id is string => Boolean(id));
  if (stops.length) return stops.every((id) => ends.includes(id));
  return Boolean(item.bus && busNumbers.some((n) => n.toUpperCase() === item.bus!.toUpperCase()));
}

export function timeAgo(t: number, now: number): string {
  const minutes = Math.max(0, Math.round((now - t) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
