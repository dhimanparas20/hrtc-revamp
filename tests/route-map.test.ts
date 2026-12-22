import { describe, expect, it } from "vitest";
import { decodeLine, distanceKm, encodeLine, placeStop, planRoute, readTowns, simplify, type Point } from "@/lib/route-map/plan";
import { ALIASES, TOWNS } from "@/lib/route-map/towns";

const plan = (origin: string, destination: string, via: string, from = origin, to = destination) =>
  planRoute({ origin, destination, via, from, to });
const names = (...args: Parameters<typeof plan>) => plan(...args)?.stops.map((s) => s.name);

describe("town list", () => {
  it("points every alias at a town, and never hides a town behind one", () => {
    for (const [alias, town] of Object.entries(ALIASES)) {
      expect(TOWNS, alias).toHaveProperty([town]);
      expect(TOWNS, alias).not.toHaveProperty([alias]);
    }
  });
  it("keeps every town in the area HRTC serves", () => {
    for (const [name, [lat, lng]] of Object.entries(TOWNS)) {
      expect(lat > 27 && lat < 34.5 && lng > 73 && lng < 79, name).toBe(true);
    }
  });
});

describe("readTowns", () => {
  it("reads HRTC's separators, short forms and long names", () => {
    expect(readTowns("LAHROO-SIHUNTA-KGR-HMR-BLP").towns).toEqual(["LAHRU", "SIHUNTA", "KANGRA", "HAMIRPUR", "BILASPUR"]);
    expect(readTowns("JAWALI NAGROTA-SURIAN RAJA-KA-TALAB").towns).toEqual(["JAWALI", "NAGROTA SURIAN", "RAJA KA TALAB"]);
    expect(readTowns("KALKA BYPASS · OLD PANCHKULA · VIA 4 LANE")).toEqual({ towns: ["KALKA", "PANCHKULA"], missing: [] });
  });
  it("lists what it does not know instead of guessing", () => {
    expect(readTowns("BHOTA MEHRE BANGANA")).toEqual({ towns: ["BHOTA", "BANGANA"], missing: ["MEHRE"] });
    expect(readTowns("DHARAMPUR -SOLAN")).toEqual({ towns: ["SOLAN"], missing: ["DHARAMPUR"] });
  });
  it("does not mistake a stop for a town with a similar name", () => {
    expect(placeStop("DHARAMPUR SLN")).toBe("DHARAMPUR SLN");
    expect(placeStop("DHARAMPUR MND")).toBeNull();
    expect(placeStop("CHANDIGARH 43")).toBe("CHANDIGARH");
  });
});

describe("planRoute", () => {
  it("joins the start, the via towns and the end", () => {
    const route = plan("HAMIRPUR", "CHANDIGARH 43", "BHOTA MEHRE BANGANA UNA ROPAR KHARAR")!;
    expect(route.stops.map((s) => s.name)).toEqual(["Hamirpur", "Bhota", "Bangana", "Una", "Ropar", "Kharar", "Chandigarh"]);
    expect(route.missing).toEqual(["MEHRE"]);
    expect(route.stops[0]).toMatchObject({ role: "start", yours: "from" });
    expect(route.stops.at(-1)).toMatchObject({ role: "end", yours: "to" });
  });
  it("turns around a note written for the return trip", () => {
    expect(names("SHIMLA ISBT TUTIKANDI", "CHAMBA", "LAHROO-SIHUNTA-KGR-HMR-BLP"))
      .toEqual(["Shimla", "Bilaspur", "Hamirpur", "Kangra", "Sihunta", "Lahru", "Chamba"]);
  });
  it("adds the visitor's own stops where they fit", () => {
    const route = plan("MANALI", "DELHI ISBT KASHMIRI GATE", "BILASPUR-CHANDIGARH", "MANDI", "AMBALA CANT")!;
    expect(route.stops.map((s) => s.name)).toEqual(["Manali", "Mandi", "Bilaspur", "Chandigarh", "Ambala", "Delhi"]);
    expect(route.stops[1]!.yours).toBe("from");
    expect(route.stops[4]!.yours).toBe("to");
  });
  it("keeps a real detour but drops a town far off the line", () => {
    expect(names("JIURI", "PALAMPUR", "CHANDIGARH")).toEqual(["Jeori", "Chandigarh", "Palampur"]);
    const route = plan("HAMIRPUR", "UNA", "BHOTA LEH")!;
    expect(route.stops.map((s) => s.name)).toEqual(["Hamirpur", "Bhota", "Una"]);
    expect(route.missing).toEqual(["LEH"]);
  });
  it("draws nothing when it knows too little", () => {
    expect(plan("HARIDWAR", "DHARAMPUR MND", "NAHAN")).toBeNull();
    expect(plan("HAMIRPUR", "UNA", "")).toBeNull();
    expect(plan("HAMIRPUR", "UNA", "BHOTA ALPHA BETA")).toBeNull();
  });
});

describe("road line", () => {
  it("matches the published format and survives a round trip", () => {
    const points: Point[] = [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]];
    expect(encodeLine(points)).toBe("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
    expect(decodeLine(encodeLine(points))).toEqual(points);
  });
  it("drops only points that hardly move the line", () => {
    const start: Point = [31, 76], end: Point = [31, 76.02], bend: Point = [31.005, 76.01];
    expect(simplify([start, [31.00001, 76.01], end])).toEqual([start, end]);
    expect(simplify([start, bend, end])).toEqual([start, bend, end]);
  });
  it("measures distance", () => expect(distanceKm([31.104, 77.142], [30.72, 76.76])).toBeCloseTo(56, -1));
});
