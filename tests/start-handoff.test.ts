import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startHandoff } from "@/lib/hrtc/handoff";

const handoff = { sessionUrl: "https://hrtc.test/session", action: "https://hrtc.test/book", fields: [["seatDetails", "35"]] as [string, string][] };

function fakeTab() {
  const state = { onHrtc: false, visited: "" };
  const tab = {
    closed: false,
    document: { title: "", body: { textContent: "" } },
    location: {
      get href() {
        if (state.onHrtc) throw new Error("cross-origin");
        return "about:blank";
      },
      set href(url: string) { state.visited = url; },
    },
  };
  return { tab, state };
}

describe("startHandoff", () => {
  const submit = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    submit.mockClear();
    vi.stubGlobal("document", {
      createElement: () => ({ append() {}, remove() {}, submit }),
      body: { append() {} },
    });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const open = (tab: unknown) => vi.stubGlobal("window", { open: () => tab });

  it("submits only after HRTC has responded in the tab", async () => {
    const { tab, state } = fakeTab();
    open(tab);
    const result = startHandoff(handoff);
    expect(state.visited).toBe(handoff.sessionUrl);
    vi.advanceTimersByTime(1000);
    expect(submit).not.toHaveBeenCalled();
    state.onHrtc = true;
    vi.advanceTimersByTime(200);
    expect(await result).toBe("sent");
    expect(submit).toHaveBeenCalledTimes(1);
  });
  it("reports a blocked tab", async () => {
    open(null);
    expect(await startHandoff(handoff)).toBe("blocked");
  });
  it("reports a closed tab without submitting", async () => {
    const { tab } = fakeTab();
    open(tab);
    const result = startHandoff(handoff);
    tab.closed = true;
    vi.advanceTimersByTime(200);
    expect(await result).toBe("closed");
    expect(submit).not.toHaveBeenCalled();
  });
  it("gives up when HRTC does not respond", async () => {
    open(fakeTab().tab);
    const result = startHandoff(handoff);
    vi.advanceTimersByTime(21_000);
    expect(await result).toBe("timeout");
    expect(submit).not.toHaveBeenCalled();
  });
});
