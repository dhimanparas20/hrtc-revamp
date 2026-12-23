import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { userAgent } from "next/server";

export interface ClientContext {
  device: string;
  browser: string;
  os: string;
  country: string;
  city: string;
  ip: string;
  region: string;
  /** "31.10,77.17", worked out from the IP address by Vercel. */
  coords: string;
  browserVersion: string;
  osVersion: string;
  model: string;
}

export const clientIp = (headers: Headers) => headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
export const hashIp = (ip: string) => createHash("sha256").update(ip).digest("hex").slice(0, 24);

const plain = (value: string | null | undefined, max = 40) => (value ?? "").replace(/[^\p{L}\p{N} .'()-]/gu, "").trim().slice(0, max);

function decode(value: string | null): string {
  try {
    return decodeURIComponent(value ?? "");
  } catch {
    return "";
  }
}

const AUTOMATED = /HeadlessChrome|Lighthouse|Playwright|Puppeteer|vercel-screenshot/i;

/** Device from the browser, and an approximate place from Vercel's headers. For the admin only. */
export function clientContext(headers: Headers): ClientContext & { isBot: boolean } {
  const ua = userAgent({ headers });
  const country = headers.get("x-vercel-ip-country") ?? "";
  const ip = clientIp(headers);
  const coords = [headers.get("x-vercel-ip-latitude"), headers.get("x-vercel-ip-longitude")];
  return {
    device: ua.device.type === "mobile" || ua.device.type === "tablet" ? ua.device.type : "desktop",
    browser: plain(ua.browser.name) || "Unknown",
    os: plain(ua.os.name) || "Unknown",
    country: /^[A-Z]{2}$/.test(country) ? country : "",
    city: plain(decode(headers.get("x-vercel-ip-city"))),
    ip: isIP(ip) ? ip : "",
    region: plain(headers.get("x-vercel-ip-country-region")),
    coords: coords.every((c) => c && /^-?\d{1,3}(\.\d+)?$/.test(c)) ? coords.map((c) => Number(c).toFixed(2)).join(",") : "",
    browserVersion: plain(ua.browser.version, 20),
    osVersion: plain(ua.os.version, 20),
    model: plain([ua.device.vendor, ua.device.model].filter(Boolean).join(" ")),
    // Test tools and screenshot services run real browsers, which the usual bot check misses.
    isBot: ua.isBot || AUTOMATED.test(headers.get("user-agent") ?? ""),
  };
}
