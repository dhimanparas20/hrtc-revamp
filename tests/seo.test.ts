import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { relatedRoutes, ROUTES } from "@/lib/routes";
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
    expect(urls).toContain(`${SITE_URL}/buses/shimla-to-delhi`);
    expect(urls.some((u) => /admin|search|api/.test(u.slice(SITE_URL.length)))).toBe(false);
  });
});
