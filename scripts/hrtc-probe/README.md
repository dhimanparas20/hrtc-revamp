# HRTC browser-check probe

Answers one question before any server work is started: **does a real
Chromium, from a datacenter IP, pass HRTC's browser check and get real bus
pages?** HRTC has refused server-side requests since 24 December 2026
(403 "Please reload the page to continue"); a real browser solves its
JavaScript check on its own, so the only unknown left is the IP.

It runs the full visitor path: home page → Shimla–Delhi search for tomorrow →
one seat map. Then it replays the browser's own session cookie on one plain
fetch, which says whether a real service could run the browser rarely and
fetch cheaply in between.

## Safety

Read-only. It never submits a booking, never sends `paxInfo.do`, and holds no
seat. Opening a seat map starts a guest session but blocks nothing.

## Run it on the AWS box

Docker is all it needs:

```bash
scp -r scripts/hrtc-probe user@server:~
ssh user@server
cd hrtc-probe && bash run.sh
```

Each run writes its verdict to the console and its evidence to `out/`:

| File | What it shows |
|---|---|
| `out/headless.log`, `out/headed.log` | Verdict per mode, 0 = served, 2 = blocked |
| `out/probe-result.json` | Every step, the HRTC responses seen, egress IP, user agent |
| `out/01-home.png`, `02-results.png`, `03-seats.png` | What the browser actually saw |
| `out/results.html` | The bus list HRTC served |

The run is two full flows, a few dozen requests. On a smallest instance it
costs cents.

## Findings — 24 December 2026

Same search (ISBT Shimla → Delhi ISBT, 25/12/2026), from the Hostinger
datacenter IP, real Chromium driven end to end:

- **Headless and headed both PASS**: 22 services, 581 seats, seat view works.
- The page served to the datacenter carries every marker the app's parser
  reads (`#ForwardResults`, `.rSetForward` rows with `bt`/`stcount`,
  `SrvcSelectBtnForward`), identical to a residential capture. HRTC's markup
  has not changed.
- **Earlier "0 services" results here were a probe bug, not a block**: the
  results page renders its shell with "Services: 0" before the bus-list XHR
  populates it, and the probe read the page mid-shell. The corrected probe
  waits for the rows to settle.
- **Plain fetches are still refused** (403 "Please reload the page to
  continue."), even with the browser's own cookie. Every HRTC call must run
  inside a real browser; a warm Playwright pool on this server is enough.

## Reading the verdict

- **PASS** — HRTC serves this host through a real browser. The fetcher service
  can run here. `sessionReplay` says whether plain fetches can reuse the
  browser's cookie (they cannot), so every call runs inside the browser.
- **BLOCKED with rows never settling** — HRTC (or its AWS WAF) is treating the
  client differently after all. Compare the `markers` in `probe-result.json`
  with a residential capture to see which side changed.
- A PASS here is a fact about today. HRTC is actively reworking its setup
  (the browser check appeared 24 December 2026), so re-run this before
  building anything, and after any change in HRTC's behaviour.

Nothing here changes the app. The probe is a measurement, and every fact it
records goes stale the moment HRTC changes its setup again.
