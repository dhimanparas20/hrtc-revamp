import { describe, expect, it, vi } from "vitest";
import { startHandoff } from "@/lib/hrtc/handoff";

const handoff = { resultsUrl: "https://hrtc.test/results" };

describe("startHandoff", () => {
  it("opens HRTC's own page in the named booking tab", async () => {
    const open = vi.fn(() => ({}));
    vi.stubGlobal("window", { open });
    expect(await startHandoff(handoff)).toBe("sent");
    expect(open).toHaveBeenCalledWith(handoff.resultsUrl, "hrtc-booking");
    vi.unstubAllGlobals();
  });

  it("reports a blocked tab", async () => {
    vi.stubGlobal("window", { open: () => null });
    expect(await startHandoff(handoff)).toBe("blocked");
    vi.unstubAllGlobals();
  });
});
