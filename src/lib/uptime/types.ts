export const PARTS = ["hrtc", "search", "seats"] as const;
export type Part = (typeof PARTS)[number];
export const PART_NAMES: Record<Part, string> = { hrtc: "HRTC website", search: "Bus search", seats: "Seat maps" };

/** "changed": HRTC answered with a page this site cannot read. "skipped": there was nothing to test. */
export type State = "up" | "down" | "changed" | "skipped";
export const STATE_NAMES: Record<State, string> = { up: "Working", down: "Not working", changed: "HRTC changed its page", skipped: "Not checked" };

export type Check = Record<Part, State> & { t: number; ms: number };
export interface Change { t: number; part: Part; from: State | null; to: State }
export interface DayTotals { date: string; parts: Record<Part, { up: number; bad: number }> }
export interface UptimeReport { checks: Check[]; changes: Change[]; days: DayTotals[] }
