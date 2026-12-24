/**
 * One-question probe: does a real Chromium, from a datacenter IP, pass HRTC's
 * 24 Dec 2026 browser check and get real bus pages? Run it on the AWS server
 * before building anything on this idea. Usage: node probe.mjs
 *
 * Read-only by design. It loads pages a visitor reads, opens one seat map and
 * copies its session cookies for a single replay check. It never submits a
 * booking, never touches paxInfo.do, and holds nothing on HRTC (AGENTS.md #5).
 *
 * Exit code 0 = HRTC served the site, 2 = blocked or challenged, 1 = error.
 * Evidence lands in OUT_DIR (screenshots, HTML, probe-result.json).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT_DIR = process.env.OUT_DIR ?? "out";
const HEADED = process.env.MODE === "headed";
const HOME = "https://online.hrtchp.com/oprs-web/guest/home.do?h=1";
/** The bus-list URL the app itself calls, used for the session-replay check. */
const servicesUrl = (from, to, date) =>
  `https://online.hrtchp.com/oprs-web/forward/booking/avail/services.do?txtJourneyDate=${encodeURIComponent(date)}&startPlaceId=${from}&endPlaceId=${to}&ajaxAction=fw&singleLady=&qryType=0`;

mkdirSync(OUT_DIR, { recursive: true });

/** India "tomorrow", because the live HRTC site refuses dates in the past. */
const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
ist.setDate(ist.getDate() + 1);
const dayNum = ist.getDate();
const hrtcDate = `${String(ist.getDate()).padStart(2, "0")}/${String(ist.getMonth() + 1).padStart(2, "0")}/${ist.getFullYear()}`;

const result = { mode: HEADED ? "headed" : "headless", startedAt: new Date().toISOString(), steps: {}, network: [] };
const save = (name, data) => writeFileSync(`${OUT_DIR}/${name}`, typeof data === "string" ? data : JSON.stringify(data, null, 2));

/** Every hrtchp response with its timing, so the report shows what the WAF
 * answered and how long each step took. */
function watch(page) {
  const t0 = Date.now();
  page.on("response", (r) => {
    if (!r.url().includes("hrtchp.com")) return;
    result.network.push({ ms: Date.now() - t0, status: r.status(), url: r.url().slice(0, 140) });
  });
  page.on("console", (m) => {
    if (m.type() === "error") (result.steps.consoleErrors ??= []).push(m.text().slice(0, 200));
  });
}

let browser;
try {
  const egress = await fetch("https://api.ipify.org?format=json").then((r) => r.json()).catch(() => null);
  if (egress) result.egressIp = egress.ip;

  browser = await chromium.launch({ headless: HEADED ? false : true });
  const context = await browser.newContext({
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
    viewport: { width: 1366, height: 768 },
  });
  const page = await context.newPage();
  watch(page);
  result.userAgent = await page.evaluate(() => navigator.userAgent);

  // Step 1: the home page. The gate returns a spinner page whose script must
  // run; a real browser passes on its own, so the only question is what loads.
  await page.goto(HOME, { waitUntil: "domcontentloaded", timeout: 45000 });
  const homeOk = await page
    .waitForFunction(() => Boolean(window.jsondata?.length), null, { timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  const homeText = await page.evaluate(() => document.body.innerText.slice(0, 300));
  result.steps.home = {
    ok: homeOk,
    url: page.url(),
    stuckOnChallenge: /Loading the HRTC website/.test(homeText),
    refused: /Could not open the HRTC website|reload the page to continue/i.test(homeText),
    bodyStart: homeText.slice(0, 160),
  };
  await page.screenshot({ path: `${OUT_DIR}/01-home.png` });
  if (!homeOk) throw Object.assign(new Error("home page never finished its browser check"), { code: "blocked" });

  // Step 2: the search form, filled the way a visitor does. The popular-routes
  // link sets both places and their hidden IDs in one click.
  const routeLink = page.getByRole("link", { name: "Shimla - Delhi" }).first();
  await routeLink.click({ timeout: 15000 });
  const picked = await page
    .waitForFunction(() => Boolean(document.querySelector("#startPlaceId")?.value && document.querySelector("#endPlaceId")?.value), null, { timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  // Captured now: later steps navigate away from this page.
  const from = await page.evaluate(() => document.querySelector("#startPlaceId")?.value);
  const to = await page.evaluate(() => document.querySelector("#endPlaceId")?.value);
  result.steps.pickStops = { ok: picked, from, to };

  // Step 3: the date, tomorrow, through the page's own jQuery UI datepicker.
  const dateInput = page.locator("input[name='txtJourneyDate']");
  let dateSet = false;
  try {
    await dateInput.click({ timeout: 10000 });
    let cell = page.locator(".ui-datepicker-calendar td:not(.ui-datepicker-other-month) a").getByText(String(dayNum), { exact: true }).first();
    if (!(await cell.isVisible().catch(() => false))) {
      await page.locator(".ui-datepicker-next").first().click().catch(() => {});
    }
    await cell.click({ timeout: 5000 });
    dateSet = /^\d{2}\/\d{2}\/\d{4}$/.test((await dateInput.inputValue()) ?? "");
  } catch {
    dateSet = false;
  }
  if (!dateSet) {
    // The widget's own API is the fallback: same page, same script, less clicking.
    dateSet = await page
      .evaluate(() => {
        const el = document.querySelector("input[name='txtJourneyDate']");
        if (!window.jQuery || !el) return false;
        window.jQuery(el).datepicker("setDate", "+1d");
        return /^\d{2}\/\d{2}\/\d{4}$/.test(el.value ?? "");
      })
      .catch(() => false);
  }
  result.steps.pickDate = { ok: dateSet, date: hrtcDate };

  // Step 4: search, then read the list HRTC serves. This is the request the
  // app's own server is refused with 403 — the whole point of the probe.
  // The shell renders "(Services: 0, Seats: 0)" before the bus-list XHR
  // populates the grid, so the count must settle before it is read.
  await Promise.all([
    page.waitForURL(/avail\/services\.do/, { timeout: 30000 }),
    page.getByRole("button", { name: "Search for Bus" }).first().click({ timeout: 10000 }),
  ]);
  await page.waitForFunction(() => Boolean(document.querySelector("#ForwardResults")), null, { timeout: 30000 }).catch(() => {});
  let settled = null;
  let prev = null;
  for (let i = 0; i < 30; i++) {
    settled = await page.evaluate(() => {
      const rows = document.querySelectorAll("#ForwardResults .rSetForward").length;
      const m = document.body.innerText.match(/Services:\s*(\d+)[\s\S]*?Seats:\s*(\d+)/);
      return { rows, header: m ? Number(m[1]) : 0, seats: m ? Number(m[2]) : 0 };
    });
    if (settled.rows > 0 && settled.rows === prev?.rows) break;
    prev = settled;
    await page.waitForTimeout(1000);
  }
  // The markers the app's parser reads, so a changed HRTC page would show here.
  const markers = await page.evaluate(() => {
    const row = document.querySelector(".rSetForward");
    return {
      grid: Boolean(document.querySelector("#ForwardResults")),
      rows: document.querySelectorAll(".rSetForward").length,
      selectButtons: document.querySelectorAll("[name=SrvcSelectBtnForward]").length,
      rowBt: row?.getAttribute("bt") ?? null,
      rowStcount: row?.getAttribute("stcount") ?? null,
    };
  });
  result.steps.search = { ok: (settled?.rows ?? 0) > 0, ...settled, url: page.url(), markers };
  await page.screenshot({ path: `${OUT_DIR}/02-results.png`, fullPage: true });
  save("results.html", await page.content());

  // Step 5 (read-only): one seat map, to prove the uncached path works too.
  // Opening the layout holds nothing; only paxInfo.do does, and it is never sent.
  // The seat picker is an XHR flow, not a navigation, so wait for the boarding
  // points response instead of a URL change.
  let seats = { ok: false };
  try {
    const boardSeen = new Promise((res) => {
      const handler = (r) => {
        if (!r.url().includes("boardPoints.do")) return;
        page.off("response", handler);
        res(r.status());
      };
      page.on("response", handler);
    });
    await page.getByRole("button", { name: "Select Seats" }).first().click({ timeout: 15000 });
    const boardStatus = await Promise.race([boardSeen, page.waitForTimeout(20000).then(() => null)]);
    if (boardStatus === null) throw new Error("boarding points request never fired");
    seats = { ok: boardStatus === 200, boardStatus };
    await page.screenshot({ path: `${OUT_DIR}/03-seats.png` });
  } catch (e) {
    seats = { ok: false, error: String(e).slice(0, 160) };
  }
  result.steps.seatView = seats;

  // Step 6: session replay. If HRTC's own cookie works on a plain fetch, the
  // real service could run the browser rarely and fetch cheaply in between.
  const cookies = (await context.cookies("https://online.hrtchp.com")).map((c) => `${c.name}=${c.value}`).join("; ");
  const replay = await fetch(servicesUrl(from, to, hrtcDate), {
    method: "POST",
    redirect: "manual",
    headers: { "User-Agent": result.userAgent, Cookie: cookies },
  }).then(async (r) => {
    const body = await r.text();
    return { status: r.status, len: body.length, realPage: body.includes("Services:") || body.includes("Select Seats"), challenge: body.includes("browser-check"), bodyStart: body.slice(0, 120) };
  }).catch((e) => ({ error: String(e).slice(0, 160) }));
  result.steps.sessionReplay = replay;

  result.verdict = result.steps.search.ok ? "PASS" : "BLOCKED";
  if (result.steps.search.ok && (replay.realPage)) result.verdictNote = "session replay works too";
  if (result.steps.search.ok && !replay.realPage) result.verdictNote = "fetches need the browser; replay was refused";
} catch (e) {
  result.verdict = e.code === "blocked" ? "BLOCKED" : "ERROR";
  result.error = String(e?.message ?? e).slice(0, 300);
} finally {
  await browser?.close().catch(() => {});
  result.finishedAt = new Date().toISOString();
  save("probe-result.json", result);
  console.log(`\n=== ${result.mode.toUpperCase()} — ${result.verdict} ===`);
  for (const [name, s] of Object.entries(result.steps)) console.log(`${name}:`, JSON.stringify(s));
  console.log(`\nFull report: ${OUT_DIR}/probe-result.json  Screenshots: ${OUT_DIR}/*.png`);
  process.exit(result.verdict === "PASS" ? 0 : result.verdict === "BLOCKED" ? 2 : 1);
}
