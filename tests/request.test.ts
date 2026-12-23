import { describe, expect, it } from "vitest";
import { clientContext } from "@/lib/request";

const isBot = (ua: string) => clientContext(new Headers({ "user-agent": ua })).isBot;
const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";

describe("what counts as a visitor", () => {
  it("counts a normal browser", () => expect(isBot(chrome)).toBe(false));
  it("leaves out a headless one", () => expect(isBot(chrome.replace("Chrome/", "HeadlessChrome/"))).toBe(true));
});
