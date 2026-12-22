# HRTC Revamp

A faster, responsive way to search Himachal Road Transport Corporation (HRTC) buses, compare fares, pick a seat and look up a ticket. HRTC still takes the payment and issues the ticket on its own website.

The working name in the interface is **Pahadi Bus**.

> **Independent project.** This is not an HRTC website and is not affiliated with, endorsed by or operated by HRTC or AbhiBus. Bus data belongs to its owners.
>
> **Not open source.** The code is public to read, but you may not use it without written permission. See [Licence](#licence).

![Home page in light theme, with an animated bus on a hill road](docs/screenshots/home-light.jpg)

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [How it works](#how-it-works)
- [Caching](#caching)
- [Weather](#weather)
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

| Booking summary | |
|---|---|
| ![Booking summary with sample passenger data](docs/screenshots/summary.jpg) | Journey, passengers and fare to check before HRTC opens. |

| Home on a phone | Seat map on a phone | Summary on a phone |
|---|---|---|
| <img src="docs/screenshots/mobile-home.jpg" alt="Home page on a phone" width="260"> | <img src="docs/screenshots/mobile-seats.jpg" alt="Seat map on a phone" width="260"> | <img src="docs/screenshots/mobile-summary.jpg" alt="Booking summary on a phone" width="260"> |

## Features

**Search**
- Every starting stop HRTC lists, with only the destinations it serves from there.
- One-way and return trips, up to 60 days ahead.
- Filters for bus type and departure time. Sorting by departure, fare, duration or seats left.
- Previous and next day buttons.

**Weather**
- Forecast for both stops on the travel date: high, low, feels like, rain or snow, wind and sun times.
- Expected weather at the destination when each bus arrives.
- Loads separately, so it never delays the bus list.

**Seats and booking**
- Live seat map showing available, booked and ladies seats.
- Boarding and drop-off point selection, with an optional alternate boarding point.
- Passenger details are checked before anything is sent.
- A summary of the journey, passengers and fare to check before paying.
- The booking opens on HRTC's payment page in a new tab.

**After booking**
- **Find my ticket:** look up a ticket by ticket and mobile number, then print it or save it as a PDF.
- **Payment status:** check a payment by OB reference, mobile number or email. This opens on HRTC.
- **Bus status:** see HRTC's status for a service number or ticket.
- **Cancel a ticket:** enter the details here, then confirm on HRTC.

**Interface**
- Light and dark themes that follow the device until changed.
- Glass and neumorphic surfaces, with a border pattern based on Kullu shawls.
- An animated hill bus on the home page, with a pause button.

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript 6 |
| Styling | Tailwind CSS 4, CSS custom properties |
| HTML parsing | Cheerio (`cheerio/slim`) |
| Validation | Zod 4 |
| Cache | In memory, with optional Redis through ioredis |
| Tests | Vitest 5 |
| Hosting | Vercel or Docker |

There is no database.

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

Every setting is optional.

| Variable | Default | Purpose |
|---|---|---|
| `REDIS_URL` | empty | Shares the cache and rate limits between instances. Use `rediss://` for TLS. |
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

HRTC ties a booking to a session cookie in the visitor's browser, so this server cannot book for them. Instead:

1. After the summary, **Pay on HRTC** opens a new tab at HRTC's boarding-points URL. HRTC starts a session in that tab.
2. The app waits until the tab has reached HRTC. The browser then blocks the app from reading that tab, which is how the app knows.
3. The app posts the booking form from the visitor's browser into the same tab.
4. HRTC shows its payment page. Payment, ticket and refunds all happen there.

Passenger names, ages and contact details never reach this server during booking.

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
| Bus status by service number | 1 minute | Not served stale |
| Weather | 1 hour | 3 hours |
| Seat maps | Never cached | |
| Anything with a ticket or mobile number | Never cached | |

- **Order:** memory first, then Redis, then HRTC.
- **Stale copies:** after the fresh period, visitors still get the saved copy at once while a new one loads in the background.
- **Shared work:** simultaneous requests for the same thing on one instance make one call to HRTC. With Redis, only one instance refreshes a stale entry at a time.
- **Errors are never cached.**
- **If Redis fails**, the app uses memory and tries Redis again after about 15 seconds.

TTLs are at the top of [`src/lib/hrtc/client.ts`](src/lib/hrtc/client.ts) and [`src/lib/weather/client.ts`](src/lib/weather/client.ts). `GET /api/health` shows which cache is in use.

## Weather

Forecasts come from [Open-Meteo](https://open-meteo.com/), which needs no API key. Its free service is for non-commercial use, so a commercial launch needs a paid plan. Only the stop's coordinates and the date are sent.

- Forecasts reach 16 days ahead. For later dates, the page says when the forecast opens.
- HRTC does not publish stop coordinates. `src/lib/weather/stops.json` holds the ones that could be placed with confidence, using GeoNames data. Main towns are covered, but most small stops are not and show no weather.
- To rebuild that file, start the app and run `node scripts/locate-stops.mjs http://localhost:3000`. Review the changes before committing.

## API

These routes serve the interface. They are not a public API and may change.

| Route | Input | Returns |
|---|---|---|
| `GET /api/places` | none | Starting stops |
| `GET /api/places/{id}/destinations` | Stop ID | Destinations from that stop |
| `GET /api/services` | `from`, `to`, `date` (YYYY-MM-DD) | Buses |
| `GET /api/seats` | Bus identifiers from a search result | Stops and live seat map |
| `GET /api/weather` | `place` (stop ID), `date` | Forecast, `too-early` or `unknown-place` |
| `POST /api/tickets` | `{ ticket, mobile }` | Ticket, HRTC's message, or `unreadable` |
| `POST /api/bus-status` | `{ by: "service", service, date }` or `{ by: "ticket", ticket }` | HRTC's bus status |
| `GET /api/health` | none | `ok` and the cache in use |

Errors look like `{ "error": { "code": "timeout", "message": "..." } }`.

| Status | Code | Meaning |
|---|---|---|
| 400 | `invalid` | Input failed validation |
| 422 | `unsupported` | HRTC sells this fare type only on its own site |
| 429 | `rate_limited` | More than 60 searches, 60 forecasts or 10 lookups a minute from one IP |
| 502 | `unavailable`, `changed` | HRTC is down, or its page was not recognised |
| 504 | `timeout` | HRTC took longer than 12 seconds |

## Project structure

```text
src/
  app/                  Pages, layout, global styles
    api/                Route handlers
    search/ ticket/ cancel/
  components/           Interface components
  lib/
    hrtc/               Everything that knows about HRTC
      client.ts         Server requests and cache TTLs
      parsers.ts        Stops, buses, boarding points, seat maps
      ticket-parsers.ts Tickets and bus status
      ticket-forms.ts   Field lists for HRTC's ticket forms
      handoff.ts        Booking validation and handoff
      post-form.ts      Browser form post to HRTC
      urls.ts types.ts
    weather/            Forecast client, descriptions, stop locations
    api.ts              Input schemas and error responses
    cache.ts redis.ts rate-limit.ts
    dates.ts filters.ts trip.ts use-api.ts
tests/                  Unit tests and HRTC page fixtures
docs/screenshots/       Images in this file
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

## Deployment

### Vercel

1. Import the repository in Vercel.
2. Add `REDIS_URL` under Environment Variables if you want a shared cache. This is worth doing on Vercel, where each instance has its own memory.
3. Deploy. [`vercel.json`](vercel.json) runs functions in Mumbai (`bom1`).

### Docker

```bash
docker compose up --build -d
```

To run Redis alongside the app, add this to `.env`:

```bash
REDIS_URL=redis://redis:6379
```

Then start both:

```bash
docker compose --profile redis up --build -d
```

The app container runs as a non-root user with a read-only filesystem, no Linux capabilities and a health check. Put a reverse proxy with HTTPS in front of it. The proxy must overwrite `X-Forwarded-For`, because rate limits rely on it.

## Security and privacy

- No accounts, no analytics and no database.
- Booking details go from the browser straight to HRTC.
- Ticket lookups pass through this server to HRTC. They are not cached, stored or written to the app's logs.
- Ticket and mobile numbers are sent in request bodies, never in URLs.
- With Redis, rate limits store a shortened hash of the IP address for up to two minutes.
- A Content Security Policy restricts scripts, and forms may be sent only to this site and HRTC.

## Accessibility and responsive design

- Layouts checked at 360, 768 and 1280 pixels wide.
- Seats and main controls are at least 44 pixels.
- Keyboard focus is visible, and the first invalid field gets focus.
- Animations stop when the device asks for reduced motion, and the bus can be paused.
- Tickets have a print layout.

## Known limits

- HRTC can change its pages at any time, which would need a parser update.
- Payment, one-time codes, refunds and final cancellation happen only on HRTC.
- Smart Card and other concessions, and whole-vehicle bookings, must be made on HRTC.
- Ticket lookup was built from HRTC's pre-payment page and its "not found" reply. It has not been checked against a paid ticket.
- Child fares and sleeper layouts have had little testing.
- Seat counts in search results can be up to about 90 seconds old. The seat map is live.
- A public launch should have permission from HRTC first.

## Troubleshooting

| Problem | Try this |
|---|---|
| The HRTC tab does not open | Allow pop-ups for the site, then choose **Open HRTC** |
| "Session timed out" on HRTC | Choose **Send details again** in the app |
| "Seat already booked" on HRTC | Someone else took it. Choose another seat |
| "HRTC returned a page this app does not recognise" | HRTC's HTML has changed. Update the parser and its fixture |
| `/api/health` says `redis-unreachable` | Check the URL, password and firewall. The app keeps working from memory |

## Licence

Copyright © 2026 Paras Dhiman. All rights reserved.

You may view this repository on GitHub. You may not use, copy, modify, deploy or distribute the code without written permission. Read the full [LICENSE](LICENSE). To ask for permission, contact [@dhimanparas20](https://github.com/dhimanparas20) on GitHub.
