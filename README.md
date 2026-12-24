# HRTC Revamp

A faster, responsive way to search Himachal Road Transport Corporation (HRTC) buses, compare fares, pick a seat and look up a ticket. HRTC still takes the payment and issues the ticket on its own website.

The working name in the interface is **Pahadi Bus**. Live site: https://www.hrtc.me/

> **Independent project.** This is not an HRTC website and is not affiliated with, endorsed by or operated by HRTC or AbhiBus. Bus data belongs to its owners.
>
> **Not open source.** The code is public to read, but you may not use it without written permission. See [Licence](#licence).

![Home page in light theme, with an moving hill bus scene](docs/screenshots/home-light.jpg)

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [How it works](#how-it-works)
- [Caching](#caching)
- [Weather](#weather)
- [Route maps](#route-maps)
- [Alerts and reports](#alerts-and-reports)
- [Admin panel](#admin-panel)
- [Status page](#status-page)
- [Search engines and AI assistants](#search-engines-and-ai-assistants)
- [API](#api)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security and privacy](#security-and-privacy)
- [Accessibility and responsive design](#accessibility-and-responsive-design)
- [Known limits](#known-limits)
- [Troubleshooting](#troubleshooting)
- [Licence](#licence)

## Screenshots

| Home, dark theme | Search results |
|---|---|
| ![Home page in dark theme](docs/screenshots/home-dark.jpg) | ![Weather for both stops above the bus list](docs/screenshots/results.jpg) |
| **Live seat map** | **Ticket lookup (sample data)** |
| ![Seat map with one seat selected](docs/screenshots/seats.jpg) | ![Ticket details with sample passenger data](docs/screenshots/ticket.jpg) |

| Booking summary (sample data) | Route map |
|---|---|
| ![Booking summary with sample passenger data](docs/screenshots/summary.jpg) | ![Route map with the towns a bus passes](docs/screenshots/route-map.jpg) |

| Admin overview (sample data) | Alerts (sample data) |
|---|---|
| ![Admin overview with visitors, searches and booking steps](docs/screenshots/admin.jpg) | <img src="docs/screenshots/mobile-alerts.jpg" alt="Alerts panel on a phone" width="260"> |

| Home on a phone | Seat map on a phone | Summary on a phone |
|---|---|---|
| <img src="docs/screenshots/mobile-home.jpg" alt="Home page on a phone" width="260"> | <img src="docs/screenshots/mobile-seats.jpg" alt="Seat map on a phone" width="260"> | <img src="docs/screenshots/mobile-summary.jpg" alt="Booking summary on a phone" width="260"> |

## Features

**Search**
- Every starting stop HRTC lists, with only the destinations it serves from there.
- One-way and return trips, up to 60 days ahead.
- Filters for text, comfort, bus type, depot, departure, arrival, fare, seats left and online sale.
- Sorting by departure, arrival, journey time, fare or seats left, in either direction. Earliest departure is the default.
- Grouping by bus type, depot, departure or arrival time. Results load 20 at a time.
- Popular routes on the home page, from what people searched that day, and the visitor's own last three searches. Those stay in their browser.
- Timetable pages for popular routes, such as `/buses/shimla-to-delhi`.
- A strip of nearby dates above the results.
- When a date has no buses: the nearest days that have them, and connections with one change at Shimla, Mandi, Chandigarh, Kullu, Hamirpur or Una.
- One tap shares a bus on WhatsApp with its time, fare and a link.

**Route maps (beta)**
- A View route button on each bus opens a map with its start, via towns and end, joined along the roads.
- Switch between map and satellite. The visitor's own stops are marked.
- Labelled as approximate. Towns that could not be placed are listed, not guessed.

**Weather**
- Forecast for both stops on the travel date: high, low, feels like, rain or snow, wind and sun times.
- Expected weather at the destination when each bus arrives.
- Loads separately, so it never delays the bus list.

**Seats and booking**
- Live seat map showing available, booked and ladies seats.
- Boarding and drop-off point selection, with an optional alternate boarding point.
- Passenger details are checked before anything is sent.
- An optional tick box remembers passengers on that device. The server never receives them.
- A summary of the journey, passengers and fare to check before paying.
- The booking opens on HRTC's payment page in a new tab.

**After booking**
- **Calendar:** add the trip to Google, Apple or another calendar, without names or contact details.
- **Paid but no ticket:** steps, email details and helplines from HRTC at `/payment-help`.
- **Find my ticket:** look up a ticket by ticket and mobile number, then print it or save it as a PDF.
- **Payment status:** check a payment by OB reference, mobile number or email. This opens on HRTC.
- **Bus status:** see HRTC's status for a service number or ticket.
- **Cancel a ticket:** enter the details here, then confirm on HRTC.

**Alerts**
- A bell in the header with updates from the admin and reports from travellers, each type with its own emoji.
- Anyone can report a delay, breakdown, accident, road block, lost or found item, bad behaviour or something else.
- Browser notifications for new alerts, with traveller reports as an extra choice.
- Alerts for a route or bus also appear above matching search results.

**Feedback**
- A form at `/feedback` for bugs and ideas: name, optional email and up to 500 words.

**Admin**
- Visitors, searches, booking steps, live activity, alert review, cache tools and system status at `/admin`.
- Booking steps by route, device and browser, HRTC health by day, address limits, a pause booking button and a switch to leave out your own visits.

**Status**
- `/uptime` shows whether HRTC, bus search and seat maps work, recent problems, test results and the latest release.

**Interface**
- A live India time clock in the header.
- Each bus shows how many people have it open right now. Needs Redis.
- Visitors online now and today, on the home page and in the admin overview. Needs Redis.
- Times are shown in 12-hour form. A switch in the settings menu changes every time on the site to 24-hour, and the browser remembers the choice.
- Smart Card and Samman Card concessions, with the discount shown before payment.
- Today and Tomorrow buttons inside the departure date box.
- Buses past their departure time are labelled, going by HRTC's timetable rather than live tracking.
- English and Hindi, with one switch in the header. Stops with a confirmed Hindi spelling are shown and searchable in Hindi.
- Light theme by default. Dark theme stays on once chosen.
- Glass and neumorphic surfaces, with a border pattern based on Kullu shawls.
- A drawn hill scene with a moving bus on the home page, with a pause button. Ticket and cancel links sit in a Services menu.

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript 6 |
| Styling | Tailwind CSS 4, CSS custom properties |
| HTML parsing | htmlparser2, css-select, domutils |
| Validation | Zod 4 |
| Cache | In memory, with optional Redis through ioredis |
| Admin, analytics and alerts | Redis (required for these) |
| Tests | Vitest 5 |
| Hosting | Vercel or Docker |

There is no SQL database. Redis holds everything that is stored.

## Quick start

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. If that port is busy, run `npm run dev -- -p 3100`.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Unit tests |
| `npm run typecheck` | Generate route types, then run TypeScript |
| `npm run lint` | ESLint |

## Configuration

Every setting is optional for searching and booking. The admin panel, analytics and alerts need `REDIS_URL`.

| Variable | Default | Purpose |
|---|---|---|
| `REDIS_URL` | empty | Stores analytics, alerts and admin sessions, and shares the cache and rate limits. Use `rediss://` for TLS. |
| `ADMIN_EMAIL` | empty | Google accounts allowed into `/admin`, separated by commas. |
| `GOOGLE_CLIENT_ID` | empty | Google OAuth client ID. Sign-in stays off until all three are set. |
| `GOOGLE_CLIENT_SECRET` | empty | Secret for that client. |
| `GITHUB_TOKEN` | empty | Shows release and test results on `/uptime`. Use a fine-grained token for this repository with read access to Actions and Commit statuses. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | made automatically | Keys for browser notifications. Kept in Redis when not set. If they change, each browser signs up again on its next visit to Alerts |
| `SITE_URL` | `https://www.hrtc.me` | Public address for canonical links, the sitemap and share images. Read at build time. |
| `GOOGLE_SITE_VERIFICATION` | empty | Code from Google Search Console |
| `BING_SITE_VERIFICATION` | empty | Code from Bing Webmaster Tools |
| `PORT` | `3000` | Host port for Docker Compose |

For local development, copy `.env.example` to `.env.local`. Docker Compose reads `.env`. Git ignores both. Never commit a real Redis URL, because it contains the password.

## How it works

```mermaid
flowchart LR
  V[Visitor's browser] -->|search, seats, ticket lookup| A[Next.js API]
  A --> C{Saved copy?}
  C -->|yes| V
  C -->|no| H[HRTC website]
  H -->|HTML or JSON| P[Parsers]
  P --> A
  V -->|booking, payment status, cancellation| H
```

HRTC's site returns server-rendered HTML, and no public API was found. The server requests the same pages a visitor would, turns them into typed data and returns JSON.

### Booking handoff

Since 25 December 2026 HRTC refuses a booking started on another website, so the handoff is a link into HRTC's own booking flow:

1. After the summary, **Pay on HRTC** opens a new tab directly on HRTC's results page for the chosen route and date.
2. The visitor finds their bus there (the screen shows the service number and the seats picked here), chooses the seat on HRTC's seat map, enters the passenger details and pays.
3. Payment, ticket and refunds all happen on HRTC's own pages.

Passenger names, ages and contact details never leave the visitor's browser, and nothing is ever submitted to HRTC by this site. The ticket, payment and cancel tools likewise link to HRTC's own pages rather than posting forms.

A return trip is two separate bookings, each paid for separately.

### When HRTC changes its site

The parsers raise an error if a page does not look as expected. Visitors see a message instead of wrong fares or seats. A ticket that can only be partly read is not shown, and the visitor is offered HRTC's own page.

## Caching

The first request for something fetches it from HRTC. Later requests get the saved copy until it expires.

| Data | Fresh for | Then served while refreshing for |
|---|---|---|
| Starting stops | 12 hours | 7 days |
| Destinations | 6 hours | 7 days |
| Bus lists, fares, seats left | 30 seconds | 1 minute |
| Route page timetables | 6 hours | 7 days |
| Popular routes | 5 minutes | 1 hour |
| Bus status by service number | 1 minute | Not served stale |
| Weather | 1 hour | 3 hours |
| Route map road lines | 30 days | 60 days |
| Test and release results from GitHub | 45 seconds | Not served stale |
| Seat maps | Never cached | |
| Anything with a ticket or mobile number | Never cached | |

- **Order:** memory first, then Redis, then HRTC.
- **Stale copies:** after the fresh period, visitors still get the saved copy at once while a new one loads in the background.
- **Shared work:** simultaneous requests for the same thing on one instance make one call to HRTC. With Redis, only one instance refreshes a stale entry at a time.
- **Errors are never cached.**
- **If Redis fails**, the app uses memory and tries Redis again after about 15 seconds.

TTLs are at the top of [`src/lib/hrtc/client.ts`](src/lib/hrtc/client.ts) and [`src/lib/weather/client.ts`](src/lib/weather/client.ts). `GET /api/health` shows which cache is in use. The admin panel can view and clear cached keys. Other instances and the CDN follow within about 5 minutes.

## Weather

Forecasts come from [Open-Meteo](https://open-meteo.com/), which needs no API key. Its free service is for non-commercial use, so a commercial launch needs a paid plan. Only the stop's coordinates and the date are sent.

- Forecasts reach 16 days ahead. For later dates, the page says when the forecast opens.
- HRTC does not publish stop coordinates. `src/lib/weather/stops.json` holds the ones that could be placed with confidence, using GeoNames data. Main towns are covered, but most small stops are not and show no weather.
- To rebuild that file, start the app and run `node scripts/locate-stops.mjs http://localhost:3000`. Review the changes before committing.

## Route maps

HRTC gives only a short "via" note for each bus, not its road or GPS points. The line is therefore an estimate and can be wrong. The map is a beta feature, says so, and must not be relied on.

1. `src/lib/route-map/plan.ts` reads the note, matches it to the town list in `towns.ts`, and fixes the order when the note is written for the return trip.
2. `src/lib/route-map/client.ts` asks a road service for a line through those towns, shrinks it and saves it.
3. The browser loads [Leaflet](https://leafletjs.com/) and the map pictures only when someone opens a map.

If the road service does not answer, dashed straight lines join the towns and the page says so. A bus gets no button when its start or end is unknown, or when most of its note is.

None of these services needs an API key, and each has limits:

| Part | Service | Limits |
|---|---|---|
| Map | [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | Normal viewing with credit shown. No bulk loading, no guarantee |
| Road line | [FOSSGIS OSRM](https://routing.openstreetmap.de/about.html) | One request a second in total, light use only |
| Satellite and labels | [EOX](https://cloudless.eox.at) Sentinel-2 cloudless 2024 | CC BY-NC-SA 4.0, non-commercial. About 10 metres a pixel, so single roads are hard to see |

A busy or commercial site needs a paid or self-hosted service for all three. Keep the credits on the map.

## Alerts and reports

- Most reports go live at once, marked "Not verified". **Bad behaviour** and **Other** wait for the admin.
- Three separate visitors marking a report as wrong sends it back for review, unless the admin has checked it.
- Phone numbers, emails and links are refused in public text. Contact details for lost and found, and replies to them, are shown only to the admin.
- Reports expire by themselves, and are deleted within 90 days.
- The admin can let reports go live, review every report, or turn reporting off.
- Reports are not sent to HRTC.

### Browser notifications

- Visitors turn them on in the alerts panel. They need HTTPS, or localhost.
- **iPhone and iPad:** Apple allows them only from iOS 16.4, and only after the site is added to the Home Screen. The switch shows those steps.
- The admin chooses for each alert whether to send a notification.
- Traveller reports go only to people who ask for them, at most one every five minutes.
- Turning them off, or removing the site, deletes the delivery address.

## Admin panel

Sign-in is with Google only.

1. In Google Cloud, open **APIs & Services > Credentials** and create an OAuth client ID of type **Web application**.
2. Add each address you use as an authorised redirect URI, for example `https://www.hrtc.me/admin/auth/google/callback` and `http://localhost:3000/admin/auth/google/callback`.
3. Set `REDIS_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `ADMIN_EMAIL`, restart the app and open `/admin`.

| Page | What it does |
|---|---|
| Overview | Visitors, searches, booking steps, top routes, routes with no buses, devices, places and sources for 1, 7, 30 or 90 days. CSV export. Pause or resume booking |
| Visitors | Each visitor with IP address, place, device details and a timeline. Delete one, leave one out of the counts, or slow or block its address for up to a week. Export the list |
| Searches | Every route with searches, people, no-bus results, seats opened and pay clicks. Top stops, travel dates, weekdays and hours. A log of the last 10,000 searches. CSV export |
| Funnel | Visits at each booking step by device, browser and route, with the biggest drop marked |
| HRTC health | Success rate and reply time by day, results for each kind of page, and pages that could not be read |
| Activity | The last 1,000 actions, refreshed live |
| Alerts | Post alerts by level, route and duration. Review, check, take down or delete reports |
| Feedback | Read messages, mark them as done or delete them |
| Cache | Search and view cached keys. Clear one key, one kind or everything |
| System | Redis and HRTC status, requests, errors, admin log, sign out everywhere, reset analytics |

- Only the accounts in `ADMIN_EMAIL` get in. Removing one signs it out at once. Sessions last 12 hours.
- Visitor profiles are kept for 90 days and daily totals for 190 days.
- Clearing the cache never removes analytics or alerts.
- HRTC does not say who paid, so the last booking step is the click on **Pay on HRTC**.
- **Redis eviction:** a Redis with an `allkeys-*` policy can drop analytics when it is full. Use `volatile-ttl` or `noeviction`, with persistence on. `compose.yml` does this.

## Status page

`/uptime` is public and shows whether HRTC's website, bus search and seat maps work.

- **From inside:** open pages on the site trigger a check about every 10 minutes. It searches a busy route for tomorrow and reads one seat map. It never sends a booking, so no seat is held.
- **From outside:** [`uptime.yml`](.github/workflows/uptime.yml) opens the live site every hour. It fails when the site does not answer, or when HRTC changes a page this site reads, at most once in six hours for the same problem.
- **Releases:** the latest release and test results come from GitHub when `GITHUB_TOKEN` is set. Commit titles and links are never shown.
- Results need Redis. Daily totals and the problem log are kept for 190 days.

## Search engines and AI assistants

- `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` and `/llms.txt`.
- Every public page has its own title, description, canonical link and share image.
- Structured data: site, app, questions, breadcrumbs and bus trips. It repeats only what the page shows.
- Route pages list the next day's real timings and fares, with the time they were read from HRTC. Routes are in [`src/lib/routes.ts`](src/lib/routes.ts).
- Search results and `/admin` are not indexed.

After deploying, add the site to Google Search Console and Bing Webmaster Tools, set the verification codes and submit the sitemap.

## API

These routes serve the interface. They are not a public API and may change.

| Route | Input | Returns |
|---|---|---|
| `GET /api/places` | none | Starting stops |
| `GET /api/places/{id}/destinations` | Stop ID | Destinations from that stop |
| `GET /api/services` | `from`, `to`, `date` (YYYY-MM-DD) | Buses |
| `GET /api/alternatives` | `from`, `to`, `date`, `kind` (`days` or `hubs`) | Nearby days with buses, or connections with one change |
| `GET /api/seats` | Bus identifiers from a search result | Stops and live seat map |
| `GET /api/weather` | `place` (stop ID), `date` | Forecast, `too-early` or `unknown-place` |
| `GET /api/route-map` | `origin`, `destination`, `via`, `from`, `to` (names from a search result) | Stops, road line and unplaced towns |
| `POST /api/tickets` | `{ ticket, mobile }` | Ticket, HRTC's message, or `unreadable` |
| `POST /api/bus-status` | `{ by: "service", service, date }` or `{ by: "ticket", ticket }` | HRTC's bus status |
| `GET /api/alerts` | none | Live alerts and reports |
| `POST /api/alerts` | A report | Whether it is live or waiting for review |
| `POST /api/alerts/{id}` | A confirmation or flag | Updated report |
| `PUT /api/alerts/{id}` | Private reply to a lost and found report | Nothing |
| `GET /api/push` | none | Public key for notifications |
| `POST /api/push` | A browser subscription | `ok` |
| `DELETE /api/push` | `{ endpoint }` | `ok` |
| `POST /api/feedback` | `{ kind, name, email, text }` | `ok` |
| `POST /api/track` | One anonymous event | Nothing |
| `GET /api/stats` | none | Visitors online now and today. `null` without Redis |
| `GET /api/viewing?date=` | Travel date | How many people have each bus open now |
| `POST /api/viewing` | Date, bus and random ID | Nothing |
| `GET /api/uptime` | none | Runs a status check when one is due |
| `GET /api/health` | none | `ok` and the cache in use |

Errors look like `{ "error": { "code": "timeout", "message": "..." } }`.

| Status | Code | Meaning |
|---|---|---|
| 400 | `invalid` | Input failed validation |
| 403 | `blocked` | The admin has limited this address for now |
| 503 | `blocked` | HRTC is refusing automated requests |
| 422 | `unsupported` | HRTC sells this fare type only on its own site |
| 429 | `rate_limited` | Too many requests from one IP. Limits for each kind are in `src/lib/api.ts` |
| 502 | `unavailable`, `changed` | HRTC is down, or its page was not recognised |
| 504 | `timeout` | HRTC took longer than 12 seconds |

## Project structure

```text
src/
  app/                  Pages, layout, global styles
    api/                Route handlers
    admin/              Sign-in, panel pages, actions, CSV export
    buses/              Route timetable pages
    search/ ticket/ cancel/ alerts/ feedback/ privacy/ payment-help/ uptime/
    sitemap.ts robots.ts manifest.ts llms.txt/ opengraph-image.tsx
  components/           Interface components
    admin/              Panel charts, forms and navigation
  lib/
    hrtc/               Everything that knows about HRTC
      client.ts         Server requests, the fetcher switch and cache TTLs
      parsers.ts        Stops, buses, boarding points, seat maps
      html.ts           Finds elements in HRTC's pages
      health-log.ts     Counts requests and unreadable pages
      ticket-parsers.ts Tickets and bus status
      ticket-forms.ts   Field lists for HRTC's ticket forms
      handoff.ts        Booking validation and the HRTC booking link
      urls.ts types.ts
    route-map/          Town list, via note reader, road lines
    weather/            Forecast client, descriptions, stop locations
    admin/              Sign-in, cache tools, audit log, health
    analytics/          Event schema, recording and reading
    alerts/             Report rules and storage
    push/               Browser notifications
    feedback/           Feedback rules and storage
    uptime/             Status checks and release results
    connections.ts share.ts calendar.ts saved-passengers.ts
    routes.ts seo.ts    Route pages, metadata and structured data
    api.ts              Input schemas and error responses
    cache.ts redis.ts rate-limit.ts
    dates.ts filters.ts trip.ts use-api.ts
fetcher/                The browser service that reads HRTC's pages
  server.mjs            Warm Chromium pool, sticky seat sessions, allowlist
  validate.mjs          The pages it may fetch (never the ticket page)
scripts/hrtc-probe/     A one-off probe for testing a server's IP against HRTC
tests/                  Unit tests and HRTC page fixtures
docs/screenshots/       Images in this file
Dockerfile compose.yml  The self-hosting image and stack
```

[AGENTS.md](AGENTS.md) covers conventions, HRTC's behaviour and change checklists.

## Testing

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

Tests use saved HRTC pages in `tests/fixtures`, so they need no network. They cover parsing, booking validation, the handoff, ticket forms, caching and Redis failure. Fixtures contain no real passenger data.

Two scripts check the live pieces when they need a network:

```bash
sh scripts/compose-run.sh        # builds and starts the whole stack, then checks it
sh scripts/fetcher-contract.sh   # checks the fetcher against HRTC's current request shapes
```

GitHub Actions runs the tests, types, lint, build and `npm audit` on every push. A second workflow opens the live site every hour and fails when it does not answer or when HRTC changes a page.

Vercel builds each push but puts it live only after the `checks` job passes (Settings, Build and Deployment, Deployment Checks). Do not require the hourly `check` job there, because it does not run on a push.

## Deployment

### Vercel

1. Import the repository in Vercel.
2. Add `REDIS_URL` under Environment Variables for the admin panel, analytics, alerts and a shared cache, plus `ADMIN_EMAIL`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. Deploy. After that, every push to `main` deploys by itself. [`vercel.json`](vercel.json) runs functions in Mumbai (`bom1`).

### One server with Docker (app + browser fetcher + Redis)

Since 24 December 2026 HRTC answers plain server requests with 403, so the stack
includes a small browser service (`fetcher/`) that reads HRTC's pages through
real Chromium. The app talks to it over the Docker network with a shared
secret; the fetcher is never published to the outside.

```bash
cp .env.example .env    # then fill in at least FETCHER_SECRET
docker compose up -d --build
```

`compose.yml` brings up three services: the app (published on `APP_PORT`,
default 3000), the fetcher (private) and Redis (private, with a volume). Every
env var in `.env.example` is passed through to the app. Point your reverse proxy
with HTTPS at `APP_PORT`. The proxy must overwrite `X-Forwarded-For`, because
rate limits rely on it.

Notes:

- **The fetcher only reads.** It never submits a booking, and the ticket status
  page is not in its allowlist: a ticket number and a mobile number are personal
  data that must not pass through another server. Ticket lookups run directly
  from the app, and while HRTC blocks them the ticket page points people to
  HRTC's own site.
- Without `FETCHER_URL` and `FETCHER_SECRET` set (the Vercel setup), the app
  calls HRTC directly, exactly as before. The two deployments differ only in
  those two env vars.
- `scripts/hrtc-probe` can re-test any server before you host the stack there.

## Security and privacy

- Remembered passengers stay in that browser's local storage, only when the box is ticked. The same screen removes them.
- An address the admin limits gets error 403 or a lower rate limit for up to a week. Alerts and feedback stay open, and page views are not blocked.
- Visitors have no accounts. Analytics use a random ID stored in the browser, with the IP address, approximate place, device, browser, screen, language and time zone. They are never linked to a name, ticket or mobile number, only the admin can see them, and they are deleted 90 days after the last visit. `/privacy` explains this to visitors.
- Events follow a strict schema with no free text, and Global Privacy Control is respected.
- The admin session cookie is HTTP-only and limited to `/admin`. Redis stores only a hash of it.
- Booking details go from the browser straight to HRTC.
- Ticket lookups pass through this server to HRTC. They are not cached, stored or written to the app's logs.
- Ticket and mobile numbers are sent in request bodies, never in URLs.
- With Redis, rate limits store a shortened hash of the IP address for up to twice the length of the limit.
- A Content Security Policy restricts scripts, and forms may be sent only to this site and HRTC.

## Accessibility and responsive design

- Layouts checked at 360, 768 and 1280 pixels wide.
- Seats and main controls are at least 44 pixels.
- Keyboard focus is visible, and the first invalid field gets focus.
- Animations stop when the device asks for reduced motion, and the bus can be paused.
- Tickets have a print layout.

## Known limits

- Route maps are estimates drawn from HRTC's via notes, by the fastest road for a car. HRTC does not publish the real route.
- Hindi covers this site only. HRTC's own pages, the admin panel and less common stop names stay in English.
- HRTC can change its pages at any time, which would need a parser update.
- Payment, one-time codes, refunds and final cancellation happen only on HRTC.
- Smart Card and Samman Card work for one passenger per booking, which is HRTC's limit. Other concessions and whole-vehicle bookings must be made on HRTC.
- Ticket lookup was built from HRTC's pre-payment page and its "not found" reply. It has not been checked against a paid ticket.
- Child fares and sleeper layouts have had little testing.
- Seat counts in search results can be up to about 90 seconds old. The seat map is live.
- A public launch should have permission from HRTC first.

## Troubleshooting

| Problem | Try this |
|---|---|
| The HRTC tab does not open | Allow pop-ups for the site, then choose **Open HRTC** |
| "Session timed out" on HRTC | In the app, choose **Check if it is free**, then **Send details again** |
| "Seat already booked" on HRTC | An earlier try is holding it for about 15 to 20 minutes, or someone else took it. Wait for the timer or choose another seat |
| "HRTC returned a page this app does not recognise" | HRTC's HTML has changed. Update the parser and its fixture |
| `/uptime` says release details are not available | Set `GITHUB_TOKEN`, or replace it if it expired, then deploy again |
| Local pages do not respond at `127.0.0.1` | Open `localhost` instead. The Next.js development server blocks other addresses |
| A release waits for a check that never finishes | Remove the hourly `check` job from Deployment Checks in Vercel and keep only `checks` |
| `/api/health` says `redis-unreachable` | Check the URL, password and firewall. The app keeps working from memory |

## Licence

Copyright © 2026 Paras Dhiman. All rights reserved.

You may view this repository on GitHub. You may not use, copy, modify, deploy or distribute the code without written permission. Read the full [LICENSE](LICENSE). To ask for permission, contact [@dhimanparas20](https://github.com/dhimanparas20) on GitHub.
