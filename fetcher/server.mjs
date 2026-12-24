/**
 * The browser fetcher for this site. Since 24 December 2026 HRTC answers
 * plain server requests with 403, so this service keeps real Chromium pages
 * open on HRTC and reads its pages the way a visitor's browser does.
 *
 * In:  POST /fetch {url, method, body?, ctx?} with Bearer FETCHER_SECRET.
 * Out: {status, body, ctx}. `ctx` names the browser context that served the
 * call; the seat flow sends it back so boarding points and the seat map share
 * one HRTC session. Blocked pages are reported as {blocked: true}, and the
 * client shows its "HRTC is blocking" notice — nothing here defeats anything.
 *
 * This service only ever reads. It never submits a booking, and the ticket
 * status page is not in the allowlist because it carries a ticket number and
 * a mobile number (AGENTS.md rules 2 and 3).
 *
 * Run: node server.mjs. Needs FETCHER_SECRET; POOL sets the browser count.
 */
import { createServer } from "node:http";
import { chromium } from "playwright";
import { allowed, allowedMethod, MAX_BODY } from "./validate.mjs";

const PORT = Number(process.env.PORT ?? 8080);
const POOL = Math.max(1, Number(process.env.POOL ?? 2));
const SECRET = process.env.FETCHER_SECRET ?? "";
const WARM_URL = "https://online.hrtchp.com/oprs-web/guest/home.do?h=1";
/** One HRTC page at its slowest, covering the browser check on a cold session. */
const CALL_MS = 45_000;
/** How long a seat flow's context stays attached to its caller. */
const STICKY_MS = 120_000;
const BLOCK_MARKER = "/oprs-web/browser-check";

if (!SECRET) {
  console.error("FETCHER_SECRET is required");
  process.exit(1);
}

// --no-sandbox is standard for Chromium inside a single-purpose container;
// the service runs as an unprivileged user and only opens allowlisted pages.
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
console.log(`[fetcher] chromium up, pool of ${POOL}`);

const slots = Array.from({ length: POOL }, (_, i) => ({ id: `c${i + 1}`, context: null, page: null, ready: false, warming: null, last: 0, chain: Promise.resolve() }));

/** Opens (or reopens) one browser context and passes HRTC's browser check,
 * which a real page does on its own. */
async function warm(slot) {
  if (slot.warming) return slot.warming;
  slot.warming = (async () => {
    try {
      if (!slot.context) {
        slot.context = await browser.newContext({ locale: "en-IN", timezoneId: "Asia/Kolkata", viewport: { width: 1366, height: 768 } });
      }
      if (!slot.page || slot.page.isClosed()) slot.page = await slot.context.newPage();
      await slot.page.goto(WARM_URL, { waitUntil: "domcontentloaded", timeout: 45_000 });
      await slot.page.waitForFunction(() => Boolean(window.jsondata?.length), null, { timeout: 30_000 });
      slot.ready = true;
    } catch (e) {
      slot.ready = false;
      console.warn(`[warm ${slot.id}] failed:`, String(e).slice(0, 140));
      await slot.context?.close().catch(() => {});
      slot.context = null;
      slot.page = null;
    } finally {
      slot.warming = null;
    }
  })();
  return slot.warming;
}

/** The CSRF token HRTC's own script echoes back on every state-changing call. */
async function readToken(page) {
  return page
    .evaluate(() => {
      const meta = document.querySelector('meta[name="csrf-token"]');
      if (meta && meta.content) return meta.content;
      const m = document.cookie.match(/(?:^|; )CSRF-TOKEN=([^;]*)/);
      return m ? decodeURIComponent(m[1]) : "";
    })
    .catch(() => "");
}

/** One HRTC call, same-origin from the warmed page, like the site's own XHR. */
async function inPage(page, spec) {
  return page.evaluate(async (s) => {
    const headers = {};
    if (s.method !== "GET" && s.token) headers["X-CSRF-Token"] = s.token;
    // HRTC reads form fields from the body, so the type must say so.
    if (s.body !== undefined) headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
    const res = await fetch(s.url, { method: s.method, credentials: "same-origin", headers, body: s.body ?? undefined });
    return { status: res.status, body: await res.text() };
  }, spec);
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

/** One call at a time per browser; other contexts keep serving. */
function enqueue(slot, work) {
  const run = slot.chain.then(work, work);
  slot.chain = run.then(() => {}, () => {});
  return run;
}

/** The caller's sticky context if it is still warm, else the idle-most one. */
function pick(ctxId) {
  if (ctxId) {
    const mine = slots.find((s) => s.id === ctxId && s.ready && Date.now() - s.last < STICKY_MS);
    if (mine) return mine;
  }
  return slots.filter((s) => s.ready).sort((a, b) => a.last - b.last)[0] ?? null;
}

async function serve(spec) {
  const slot = pick(spec.ctx);
  if (!slot) throw new Error("warming");
  const result = await enqueue(slot, async () => {
    slot.last = Date.now();
    let token = await readToken(slot.page);
    let out = await withTimeout(inPage(slot.page, { ...spec, token }), CALL_MS);
    let blocked = out.status === 403 || out.body.includes(BLOCK_MARKER);
    if (!blocked) return out;
    // The session went stale: re-warm once, then try again before giving up.
    slot.ready = false;
    await warm(slot);
    if (!slot.ready) return { blocked: true, status: 403, body: "" };
    token = await readToken(slot.page);
    out = await withTimeout(inPage(slot.page, { ...spec, token }), CALL_MS);
    blocked = out.status === 403 || out.body.includes(BLOCK_MARKER);
    return blocked ? { blocked: true, status: 403, body: "" } : out;
  });
  return { ...result, ctx: slot.id };
}

const server = createServer((req, res) => {
  const json = (code, obj) => {
    res.writeHead(code, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(obj));
  };
  if (req.method === "GET" && req.url === "/healthz") {
    return json(200, { ok: true, ready: slots.filter((s) => s.ready).length, pool: POOL });
  }
  if (req.method !== "POST" || req.url !== "/fetch") return json(404, { error: "not found" });
  if (req.headers.authorization !== `Bearer ${SECRET}`) {
    console.log("[fetch] unauthorized");
    return json(401, { error: "unauthorized" });
  }

  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
    if (raw.length > MAX_BODY) req.destroy();
  });
  req.on("end", async () => {
    let spec;
    try {
      spec = JSON.parse(raw);
    } catch {
      console.log("[fetch] bad json");
      return json(400, { error: "bad json" });
    }
    if (typeof spec.url !== "string" || !allowed(spec.url)) {
      console.log(`[fetch] url not allowed: ${String(spec.url).slice(0, 120)}`);
      return json(400, { error: "url not allowed" });
    }
    if (!allowedMethod(spec.method)) return json(400, { error: "method not allowed" });
    if (spec.body !== undefined && typeof spec.body !== "string") return json(400, { error: "bad body" });
    const path = new URL(spec.url).pathname;
    try {
      const out = await serve(spec);
      console.log(`[fetch] ${spec.method} ${path} -> HRTC ${out.status}${out.blocked ? " (blocked)" : ""}`);
      return json(200, out);
    } catch (e) {
      const message = String(e?.message ?? e).slice(0, 120);
      const code = message.includes("warming") ? 503 : message.includes("timeout") ? 504 : 500;
      console.log(`[fetch] ${spec.method} ${path} -> ${code} ${message}`);
      return json(code, { error: message });
    }
  });
});

server.listen(PORT, "0.0.0.0", () => console.log(`[fetcher] listening on ${PORT}`));
void Promise.all(slots.map((s) => warm(s)));

// Any context that lost its session gets another try, forever.
setInterval(() => {
  for (const s of slots) if (!s.ready && !s.warming) void warm(s);
}, 30_000).unref();

const shutdown = () => {
  server.close();
  void browser.close();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
