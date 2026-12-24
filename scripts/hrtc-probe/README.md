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

Same search (ISBT Shimla → Delhi ISBT, 25/12/2026) within minutes of each other:

| Client | Result |
|---|---|
| Datacenter IP, headless Chrome (`HeadlessChrome` UA) | PoW passed, search served **0 services** |
| Datacenter IP, **headed** Chrome (clean `Chrome/161` UA) | PoW passed, search served **0 services** |
| Residential IP, real browser | **22 services, 581 seats** |
| Datacenter IP, plain fetch with the browser's own cookie | Hard 403 "Please reload the page to continue." |

So HRTC's gate passes fine from a datacenter, but the **data layer serves
datacenter requests a fake-empty page** (HTTP 200 with zero buses), keyed to the
IP class, not the browser. Headless-vs-headed makes no difference. A fetcher
service on a cloud host gets real-looking but empty data; only non-datacenter
IPs receive actual availability. The browser-earned cookie does not work on
plain fetches, so every data call must also run inside a real browser.

## Reading the verdict

- **Both modes PASS** — a fetcher service on this box will work; the IP is not
  the problem. `probe-result.json` → `sessionReplay` says whether plain fetches
  can reuse the browser's cookie (`realPage: true`) or every call must go
  through Chrome.
- **Headless BLOCKED, headed PASS** — the check looks at headless markers. The
  service must run headed Chrome under xvfb.
- **Both BLOCKED** — HRTC (or its AWS WAF) filters the datacenter IP itself.
  Stop there: the next step would be proxies, which is a different decision
  about cost and about the site's relationship with HRTC, not a bigger server.

Nothing here changes the app. The probe is a measurement, and every fact it
records goes stale the moment HRTC changes its setup again.
