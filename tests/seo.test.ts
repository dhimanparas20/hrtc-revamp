import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { addRecent, parseRecent } from "@/lib/recent";
import { rankRoutes, relatedRoutes, ROUTES, townKey, townName } from "@/lib/routes";
import { SITE_URL } from "@/lib/seo";

describe("route pages", () => {
  it("have unique addresses and different stops", () => {
    expect(new Set(ROUTES.map((r) => r.slug)).size).toBe(ROUTES.length);
    for (const r of ROUTES) expect(r.from.id).not.toBe(r.to.id);
  });
  it("link to the way back first", () => {
    expect(relatedRoutes(ROUTES.find((r) => r.slug === "shimla-to-delhi")!)[0]!.slug).toBe("delhi-to-shimla");
  });
  it("are in the sitemap, and private pages are not", () => {
    const urls = sitemap().map((u) => u.url);
    expect(SITE_URL).toBe("https://www.hrtc.me");
    expect(urls).toContain(`${SITE_URL}/buses/shimla-to-delhi`);
    expect(urls.some((u) => /admin|search|api/.test(u.slice(SITE_URL.length)))).toBe(false);
  });
});

describe("recent searches", () => {
  const trip = (from: string, to: string, date = "2026-12-25") => ({ from: { id: from, name: from }, to: { id: to, name: to }, date, returnDate: null });
  it("keeps the last three routes, newest first", () => {
    const list = [trip("1", "2"), trip("2", "3"), trip("3", "4"), trip("1", "2", "2026-12-30"), trip("4", "5")].reduce(addRecent, [] as ReturnType<typeof trip>[]);
    expect(list.map((t) => t.from.id + t.to.id)).toEqual(["45", "12", "34"]);
    expect(list[1]!.date).toBe("2026-12-30");
  });
  it("lists a town once, whichever of its stops was searched", () => {
    const at = (id: string, name: string) => ({ id, name });
    const ham = at("1", "HAMIRPUR"), chd = at("2", "CHANDIGARH"), chd43 = at("3", "CHANDIGARH 43"), sml = at("4", "SHIMLA OLD BUS STAND");
    const saved = [
      { from: ham, to: chd43, date: "2026-12-23", returnDate: null },
      { from: ham, to: chd, date: "2026-12-23", returnDate: null },
      { from: chd, to: ham, date: "2026-12-24", returnDate: null },
    ];
    expect(parseRecent(JSON.stringify(saved)).map((t) => t.from.id + t.to.id)).toEqual(["13", "21"]);
    expect(addRecent(saved.slice(0, 1), saved[1]!)).toEqual([saved[1]]);
    expect(townKey(chd43)).toBe("Chandigarh");
    expect(townKey(sml)).toBe("Shimla Old Bus Stand");
    expect(rankRoutes([{ from: sml, to: ham, score: 3 }, { from: ham, to: chd, score: 2 }, { from: ham, to: chd43, score: 4 }]))
      .toEqual([{ from: ham, to: chd43 }, { from: sml, to: ham }]);
    expect(rankRoutes([{ from: chd, to: chd43, score: 9 }])).toEqual([]);
  });
  it("ignores damaged data", () => {
    expect(parseRecent("{oops")).toEqual([]);
    expect(parseRecent('[{"from":null},{"from":{"id":"x","name":"a"}}]')).toEqual([]);
  });
  it("shortens stop names", () => {
    expect(townName({ id: "1497338854193", name: "SHIMLA ISBT TUTIKANDI" })).toBe("Shimla");
    expect(townName({ id: "9", name: "NEW BUS STAND" })).toBe("New Bus Stand");
  });
});
