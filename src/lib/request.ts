import "server-only";
import { createHash } from "node:crypto";
import { userAgent } from "next/server";

export interface ClientContext {
  device: string;
  browser: string;
  os: string;
  country: string;
  city: string;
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

/** Device from the browser, and an approximate place from Vercel's headers. Never the IP address. */
export function clientContext(headers: Headers): ClientContext & { isBot: boolean } {
  const ua = userAgent({ headers });
  const country = headers.get("x-vercel-ip-country") ?? "";
  return {
    device: ua.device.type === "mobile" || ua.device.type === "tablet" ? ua.device.type : "desktop",
    browser: plain(ua.browser.name) || "Unknown",
    os: plain(ua.os.name) || "Unknown",
    country: /^[A-Z]{2}$/.test(country) ? country : "",
    city: plain(decode(headers.get("x-vercel-ip-city"))),
    isBot: ua.isBot,
  };
}
