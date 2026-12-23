import type { NextRequest } from "next/server";

export const FLOW_COOKIE = "pahadi_oauth";

/**
 * The address the browser used. Behind a proxy, request.url can name the inside host.
 * A forged Host header gains nothing: Google only redirects to registered addresses.
 */
export function siteOrigin(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return `${protocol.split(",")[0]}://${host.split(",")[0]}`;
}
