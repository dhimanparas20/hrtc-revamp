import { afterEach, expect, it, vi } from "vitest";
import { getOrigins, loadServices } from "@/lib/hrtc/client";

const html = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/html;charset=UTF-8" } });
afterEach(() => vi.unstubAllGlobals());

it("reports HRTC's browser check as blocked, and does not try to pass it", async () => {
  const fetch = vi.fn(async () => html('<script>var u="/oprs-web/browser-check";</script>'));
  vi.stubGlobal("fetch", fetch);
  await expect(getOrigins()).rejects.toMatchObject({ code: "blocked" });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("reports a refused search as blocked", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => html("Please reload the page to continue.", 403)));
  await expect(loadServices("1", "2", "2027-01-05")).rejects.toMatchObject({ code: "blocked" });
});
