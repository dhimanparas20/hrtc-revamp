/**
 * Pure request rules for the fetcher, kept apart from the server so tests can
 * import them without a browser.
 *
 * The ticket status page is missing from the allowlist on purpose: it carries
 * a ticket number and a mobile number, which are personal data and must never
 * reach this server (AGENTS.md rules 2 and 3). The booking submit page is not
 * here because this service only ever reads.
 */
const ALLOWED_PATHS = new Set([
  "/oprs-web/guest/home.do",
  "/oprs-web/ajax/endPlaces/load.do",
  "/oprs-web/forward/booking/avail/services.do",
  "/oprs-web/avail/services.do",
  "/oprs-web/ajax/forward/layout/boardPoints.do",
  "/oprs-web/ajax/forward/layout/view.do",
  "/oprs-web/tickets/status/serviceDetails.do",
]);

const HRTC_HOST = "online.hrtchp.com";

/** True when the url is an HRTC page this service may fetch. */
export function allowed(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return u.protocol === "https:" && u.hostname === HRTC_HOST && ALLOWED_PATHS.has(u.pathname);
}

/** The fetcher only speaks small JSON; anything bigger is refused outright. */
export const MAX_BODY = 8192;

/** The methods the pages this service serves actually use. */
export function allowedMethod(method) {
  return method === "GET" || method === "POST";
}
