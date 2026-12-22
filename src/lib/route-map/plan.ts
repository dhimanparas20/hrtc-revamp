import { ALIASES, TOWNS } from "./towns";

export type Point = [latitude: number, longitude: number];
export type StopRole = "start" | "via" | "end";

export interface MapStop {
  name: string;
  at: Point;
  role: StopRole;
  /** The visitor's own boarding or leaving town. */
  yours?: "from" | "to";
}

export interface RoutePlan {
  stops: MapStop[];
  /** Words in HRTC's note that could not be placed. Shown as they are. */
  missing: string[];
}

export interface RouteInput {
  origin: string;
  destination: string;
  via: string;
  from: string;
  to: string;
}

/** What /api/route-map returns. */
export interface RouteMapData extends RoutePlan {
  /** Google-style encoded line along the roads. Null when the road service did not answer. */
  line: string | null;
  km: number | null;
}

/** A town this far off the line is more likely another place with the same name. */
const MAX_DETOUR_KM = 160;
/** Words about the road or the stand, not a town. */
const NOISE = /^(VIA|FOUR|4|LANE|4LANE|FOURLANE|FORELANE|FORELINE|LINE|BYPASS|BY|PASS|FLYOVER|OLD|NEW|ISBT|TUTIKANDI|KASHMIRI|GATE|BUS|STAND|AND)$/;
const LONGEST = 3;

const words = (text: string) => text.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);

function lookup(phrase: string): string | null {
  if (Object.hasOwn(TOWNS, phrase)) return phrase;
  return Object.hasOwn(ALIASES, phrase) ? ALIASES[phrase]! : null;
}

/** Splits a note into known towns and leftovers, longest names first, so "NAGROTA SURIAN" is not "NAGROTA". */
export function readTowns(text: string): { towns: string[]; missing: string[] } {
  const list = words(text);
  const towns: string[] = [];
  const missing: string[] = [];
  for (let i = 0; i < list.length;) {
    let size = Math.min(LONGEST, list.length - i);
    let town: string | null = null;
    for (; size > 0 && !(town = lookup(list.slice(i, i + size).join(" "))); size--);
    if (town) towns.push(town);
    else if (!NOISE.test(list[i]!)) missing.push(list[i]!);
    i += Math.max(size, 1);
  }
  return { towns, missing };
}

/** One stop name. Null unless every word is accounted for, so "DHARAMPUR MND" is not the Dharampur near Solan. */
export function placeStop(name: string): string | null {
  const { towns, missing } = readTowns(name.replace(/\(\d+\)/g, " "));
  return towns.length === 1 && !missing.length ? towns[0]! : null;
}

const at = (key: string): Point => [TOWNS[key]![0], TOWNS[key]![1]];

export function distanceKm(a: Point, b: Point): number {
  const r = Math.PI / 180;
  const x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r);
  return 6371 * Math.hypot(x, (b[0] - a[0]) * r);
}

const between = (a: string, b: string) => distanceKm(at(a), at(b));
const lengthOf = (keys: string[]) => keys.slice(1).reduce((sum, key, i) => sum + between(keys[i]!, key), 0);
const detour = (a: string, b: string, c: string) => between(a, b) + between(b, c) - between(a, c);

/** Orders the towns a bus passes. Null when too little is known to draw an honest line. */
export function planRoute({ origin, destination, via, from, to }: RouteInput): RoutePlan | null {
  const start = placeStop(origin);
  const end = placeStop(destination);
  if (!start || !end || start === end || !via.trim()) return null;
  const boarding = placeStop(from);
  const leaving = placeStop(to);

  const { towns, missing } = readTowns(via);
  const middle = [...new Set(towns)].filter((key) => key !== start && key !== end);
  if (missing.length > middle.length) return null;

  // Some notes are written for the return direction.
  const forward = [start, ...middle, end];
  const backward = [start, ...middle.toReversed(), end];
  let keys = lengthOf(backward) < lengthOf(forward) ? backward : forward;

  for (;;) {
    let worst = 0;
    for (let i = 1; i < keys.length - 1; i++) {
      const extra = detour(keys[i - 1]!, keys[i]!, keys[i + 1]!);
      if (extra > MAX_DETOUR_KM && (!worst || extra > detour(keys[worst - 1]!, keys[worst]!, keys[worst + 1]!))) worst = i;
    }
    if (!worst) break;
    missing.push(TOWNS[keys[worst]!]![2] ?? keys[worst]!);
    keys = keys.filter((_, i) => i !== worst);
  }

  // The bus does call at the visitor's own stops, so they go where they lengthen the line least.
  for (const key of [boarding, leaving]) {
    if (!key || keys.includes(key)) continue;
    let best = 1;
    for (let i = 2; i < keys.length; i++) {
      if (detour(keys[i - 1]!, key, keys[i]!) < detour(keys[best - 1]!, key, keys[best]!)) best = i;
    }
    if (detour(keys[best - 1]!, key, keys[best]!) <= MAX_DETOUR_KM) keys.splice(best, 0, key);
  }

  return {
    missing,
    stops: keys.map((key, i) => ({
      name: TOWNS[key]![2] ?? key.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()),
      at: at(key),
      role: i === 0 ? "start" : i === keys.length - 1 ? "end" : "via",
      ...(key === boarding ? { yours: "from" as const } : key === leaving ? { yours: "to" as const } : {}),
    })),
  };
}

/** Drops points that move the line by less than this. Hill roads bend a lot, so a full line is large. */
const TOLERANCE_KM = 0.02;

export function simplify(points: Point[]): Point[] {
  if (points.length < 3) return points;
  const keep = new Set([0, points.length - 1]);
  const spans: [number, number][] = [[0, points.length - 1]];
  while (spans.length) {
    const [a, b] = spans.pop()!;
    let far = 0, index = 0;
    for (let i = a + 1; i < b; i++) {
      const away = offLine(points[i]!, points[a]!, points[b]!);
      if (away > far) { far = away; index = i; }
    }
    if (far > TOLERANCE_KM) {
      keep.add(index);
      spans.push([a, index], [index, b]);
    }
  }
  return points.filter((_, i) => keep.has(i));
}

function offLine(p: Point, a: Point, b: Point): number {
  const width = Math.cos((a[0] * Math.PI) / 180);
  const [bx, by] = [(b[1] - a[1]) * width, b[0] - a[0]];
  const [px, py] = [(p[1] - a[1]) * width, p[0] - a[0]];
  const length = bx * bx + by * by;
  const along = length ? Math.min(1, Math.max(0, (px * bx + py * by) / length)) : 0;
  return Math.hypot(px - along * bx, py - along * by) * 111.2;
}

/** The reverse of decodeLine. */
export function encodeLine(points: Point[]): string {
  let out = "";
  let last: Point = [0, 0];
  for (const point of points) {
    const now: Point = [Math.round(point[0] * 1e5), Math.round(point[1] * 1e5)];
    for (const step of [now[0] - last[0], now[1] - last[1]]) {
      let value = step < 0 ? ~(step << 1) : step << 1;
      for (; value >= 32; value >>= 5) out += String.fromCharCode((32 | (value & 31)) + 63);
      out += String.fromCharCode(value + 63);
    }
    last = now;
  }
  return out;
}

/** Decodes the road service's line format (precision 5). */
export function decodeLine(line: string): Point[] {
  const points: Point[] = [];
  let i = 0, lat = 0, lng = 0;
  const next = () => {
    let shift = 0, value = 0, byte: number;
    do {
      byte = line.charCodeAt(i++) - 63;
      value |= (byte & 31) << shift;
      shift += 5;
    } while (byte >= 32);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < line.length) {
    lat += next();
    lng += next();
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}
