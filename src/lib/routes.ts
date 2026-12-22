import type { Place } from "./hrtc/types";

/** Towns with their own route pages, and the HRTC stop used for each. */
const TOWNS = {
  "shimla": { town: "Shimla", id: "1497338854193", name: "SHIMLA ISBT TUTIKANDI" },
  "delhi": { town: "Delhi", id: "1497516974425", name: "DELHI ISBT KASHMIRI GATE" },
  "manali": { town: "Manali", id: "1497339724869", name: "MANALI" },
  "chandigarh": { town: "Chandigarh", id: "1497953751052", name: "CHANDIGARH 43" },
  "dharamshala": { town: "Dharamshala", id: "1497339882915", name: "DHARAMSHALA" },
  "hamirpur": { town: "Hamirpur", id: "1497344070950", name: "HAMIRPUR" },
  "mandi": { town: "Mandi", id: "1497339831150", name: "MANDI" },
  "kullu": { town: "Kullu", id: "1497339752510", name: "KULLU" },
  "haridwar": { town: "Haridwar", id: "1497340387004", name: "HARIDWAR" },
  "palampur": { town: "Palampur", id: "1497366026003", name: "PALAMPUR" },
  "chamba": { town: "Chamba", id: "1497340058257", name: "CHAMBA" },
  "solan": { town: "Solan", id: "1497338898631", name: "SOLAN" },
  "rampur": { town: "Rampur", id: "1497344815167", name: "RAMPUR" },
  "una": { town: "Una", id: "1497339927971", name: "UNA" },
  "baijnath": { town: "Baijnath", id: "1497339951111", name: "BAIJNATH" },
  "dehradun": { town: "Dehradun", id: "1497343627503", name: "DEHRADUN" },
  "dalhousie": { town: "Dalhousie", id: "1497340088432", name: "DALHOUSIE" },
  "amritsar": { town: "Amritsar", id: "1497343790394", name: "AMRITSAR" },
  "reckong-peo": { town: "Reckong Peo", id: "1497344147203", name: "RECONGPEO" },
} as const;
type Town = keyof typeof TOWNS;

/** Checked against HRTC: each had at least one bus when it was added. */
const PAIRS: [Town, Town][] = [
  ["shimla", "delhi"],
  ["delhi", "shimla"],
  ["delhi", "manali"],
  ["manali", "delhi"],
  ["chandigarh", "shimla"],
  ["shimla", "chandigarh"],
  ["chandigarh", "manali"],
  ["manali", "chandigarh"],
  ["shimla", "manali"],
  ["manali", "shimla"],
  ["delhi", "dharamshala"],
  ["dharamshala", "delhi"],
  ["chandigarh", "dharamshala"],
  ["dharamshala", "chandigarh"],
  ["shimla", "dharamshala"],
  ["dharamshala", "shimla"],
  ["chandigarh", "hamirpur"],
  ["hamirpur", "chandigarh"],
  ["delhi", "hamirpur"],
  ["hamirpur", "delhi"],
  ["shimla", "mandi"],
  ["mandi", "shimla"],
  ["chandigarh", "mandi"],
  ["delhi", "mandi"],
  ["delhi", "kullu"],
  ["kullu", "delhi"],
  ["chandigarh", "kullu"],
  ["shimla", "haridwar"],
  ["haridwar", "shimla"],
  ["delhi", "palampur"],
  ["palampur", "delhi"],
  ["delhi", "chamba"],
  ["chamba", "delhi"],
  ["shimla", "solan"],
  ["shimla", "rampur"],
  ["delhi", "una"],
  ["chandigarh", "una"],
  ["manali", "dharamshala"],
  ["delhi", "solan"],
  ["shimla", "hamirpur"],
  ["shimla", "chamba"],
  ["delhi", "baijnath"],
  ["baijnath", "delhi"],
  ["shimla", "kullu"],
  ["shimla", "dehradun"],
  ["manali", "haridwar"],
  ["delhi", "dalhousie"],
  ["manali", "amritsar"],
  ["shimla", "reckong-peo"],
];

export interface Route { slug: string; fromTown: string; toTown: string; from: Place; to: Place }

export const ROUTES: Route[] = PAIRS.map(([a, b]) => ({
  slug: `${a}-to-${b}`,
  fromTown: TOWNS[a].town, toTown: TOWNS[b].town,
  from: { id: TOWNS[a].id, name: TOWNS[a].name }, to: { id: TOWNS[b].id, name: TOWNS[b].name },
}));

const towns = new Map<string, string>(Object.values(TOWNS).map((t) => [t.id, t.town]));
/** "Shimla" for "SHIMLA ISBT TUTIKANDI". Other stops only change case. */
export const townName = (p: Place) => towns.get(p.id) ?? p.name.toLowerCase().replace(/(^|[^\p{L}])\p{L}/gu, (c) => c.toUpperCase());

/** The same for every stop of a town, so "Chandigarh" and "Chandigarh 43" are listed once. */
export const townKey = (p: Place) => townName(p).replace(/( (Isbt|\d+))+$/i, "");
export const pairKey = (from: Place, to: Place) => `${townKey(from)}|${townKey(to)}`;

/**
 * One entry for each pair of towns, most searched first. Scores of a town's stops are added together,
 * and the most searched stop pair stands for them.
 */
export function rankRoutes(list: { from: Place; to: Place; score: number }[]): { from: Place; to: Place }[] {
  const towns = new Map<string, { from: Place; to: Place; total: number; best: number }>();
  for (const { from, to, score } of list) {
    if (townKey(from) === townKey(to)) continue;
    const seen = towns.get(pairKey(from, to));
    if (!seen) towns.set(pairKey(from, to), { from, to, total: score, best: score });
    else {
      seen.total += score;
      if (score > seen.best) Object.assign(seen, { from, to, best: score });
    }
  }
  return [...towns.values()].sort((a, b) => b.total - a.total).map(({ from, to }) => ({ from, to }));
}

export const findRoute = (slug: string) => ROUTES.find((r) => r.slug === slug);
export const routeTitle = (r: Route) => `${r.fromTown} to ${r.toTown}`;

/** The way back first, then routes that share a town. */
export function relatedRoutes(route: Route, max = 8): Route[] {
  const score = (r: Route) => (r.from.id === route.to.id && r.to.id === route.from.id ? 0 : r.from.id === route.from.id ? 1 : r.to.id === route.to.id ? 2 : 3);
  return ROUTES.filter((r) => r.slug !== route.slug && score(r) < 3).sort((a, b) => score(a) - score(b)).slice(0, max);
}
