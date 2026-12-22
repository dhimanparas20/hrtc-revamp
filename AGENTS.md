# AGENTS.md

Guide for anyone, human or coding agent, changing this codebase. Read it before editing. [README.md](README.md) covers features, setup and deployment.

## What this is

A Next.js interface for HRTC bus search, seat selection and ticket lookup. The server reads HRTC's web pages and returns typed JSON. HRTC handles payment, tickets and refunds. There is no database.

The code is proprietary. See [LICENSE](LICENSE).

## Rules that must not be broken

1. **Never show guessed data.** If a page is not recognised, throw `HrtcParseError` or return `unreadable`. Do not fall back to a default fare, seat or status.
2. **Never send booking details to this server.** Names, ages, mobile numbers and emails go from the browser to HRTC.
3. **Never put personal data in a URL**, a log line or the cache. Ticket lookups are `POST` and `no-store`.
4. **Never cache seat maps.** People choose a seat from them.
5. **Never pay, confirm a cancellation or hold seats in automated tests.** Submitting a booking holds a real seat.
6. **Never commit secrets.** `REDIS_URL` belongs in `.env.local`, `.env` or the host's settings.
7. **Do not present the site as HRTC.** Keep the footer notice, and do not use HRTC's logo.

## Commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Develop | `npm run dev` |
| Test everything | `npm test` |
| Test one file | `npx vitest run tests/parsers.test.ts` |
| Types | `npm run typecheck` |
| Lint | `npm run lint` |
| Build | `npm run build` |

Before calling a change done, run tests, types, lint and build. `typecheck` runs `next typegen` first because `PageProps` comes from generated types. Running `tsc` alone on a clean checkout fails.

## Architecture

```text
Component -> useApi / fetch -> app/api route -> lib/api respond()
          -> lib/hrtc/client -> cached() -> HRTC -> parser -> typed result
```

| File | Responsibility |
|---|---|
| `src/lib/hrtc/client.ts` | The only server code that calls HRTC. Timeout, error codes, TTLs |
| `src/lib/hrtc/parsers.ts` | Pure functions from HTML to types for stops, buses, boarding and seats |
| `src/lib/hrtc/ticket-parsers.ts` | The same for tickets and bus status |
| `src/lib/hrtc/ticket-forms.ts` | Input patterns and form fields. Shared by browser and server |
| `src/lib/hrtc/handoff.ts` | Validates a booking, builds HRTC's fields, controls the new tab |
| `src/lib/hrtc/post-form.ts` | Posts a hidden form from the browser |
| `src/lib/api.ts` | Zod schemas, `respond()`, rate limits, error format |
| `src/lib/cache.ts` | `cached(key, policy, load)` with memory and Redis |
| `src/lib/redis.ts` | One lazy client, 15-second cool-down after failure |
| `src/lib/rate-limit.ts` | Per-IP limits, shared through Redis when set |
| `src/components/seat-sheet.tsx` | Seats, passengers and handoff steps |
| `src/components/ticket-tools.tsx` | Ticket, payment and bus status tabs |
| `src/components/hill-road.tsx` | Animated bus |

Files that import `server-only` must not be imported by client components. Vitest replaces that package with `tests/server-only.ts`.

## How HRTC behaves

Base URL: `https://online.hrtchp.com/oprs-web`

| Purpose | Request | Notes |
|---|---|---|
| Starting stops | `GET /guest/home.do?h=1` | Embedded in the page as `var jsondata` |
| Destinations | `GET /ajax/endPlaces/load.do?startPlaceId=` | JSON |
| Buses | `POST /forward/booking/avail/services.do` | HTML. No session needed |
| Boarding points | `GET /ajax/forward/layout/boardPoints.do` | HTML. **Starts the guest session** |
| Seat map | `POST /ajax/forward/layout/view.do` | Needs that session cookie |
| Submit booking | `POST /booking/paxInfo.do` | Needs that session. **Holds seats** |
| Ticket lookup | `POST /tickets/status.do?isTranxSuccess=1&pnrSearch=1` | HTML |
| Bus status | `POST /tickets/status/serviceDetails.do` | HTML |
| Payment status | `POST /trxn/status/generate/otp.do` | May send a code. Browser only |
| Start cancellation | `POST /booking/generate/otp.do?otpType=2` | May send a code. Browser only |

Details that are easy to miss:

- Dates are `dd/MM/yyyy`. The app uses `YYYY-MM-DD` and converts with `toHrtcDate`.
- "Today" means today in India. Use `todayInIndia()`, never the server's local date.
- Without a session, HRTC returns status 200 with a small timeout page, not an error status.
- Rejections also come back as status 200, with the message in `#errorMsg`.
- Gender codes: male 24, female 25, transgender 27. Passenger types: adult 16, child 17 (age 11 or under).
- One booking takes up to six passengers. The seat layout page gives the limit.
- Return trips are booked as two one-way trips.
- Ticket pages mix three table styles. `readRows` in `ticket-parsers.ts` handles all three.

## Booking handoff

The order in `startHandoff` matters:

1. Open the named tab directly inside the click handler. Any `await` before it can trigger the pop-up blocker.
2. Send the tab to the boarding-points URL so HRTC sets its cookie.
3. Poll until reading the tab's address throws, which means it is on HRTC's origin.
4. Post the form to the same tab.

Do not add `noopener` to that window. The app needs the reference to it. If the target host changes, update `form-action` in `next.config.ts` too.

## Caching

- Add TTLs as named policies at the top of `client.ts`.
- Build keys only from public values such as stop IDs, dates and service numbers.
- Change the `hrtc:v1:` prefix in `cache.ts` when a cached type changes shape, so old entries are ignored.
- Redis must stay optional. Every Redis call needs a memory fallback and `warnRedis`.
- Never log the Redis URL.

## Code conventions

- TypeScript strict mode. Avoid `any`, and use `import type` for types.
- Validate every API input with Zod, and every HRTC response in a parser.
- Server components by default. Add `"use client"` only for state, effects or browser APIs.
- Pages that depend on today's date call `await connection()` so they are not prerendered.
- Comments explain why, not what.
- Add a dependency only when the platform or an existing one cannot do the job.
- `overrides` in `package.json` pins patched versions of `parse5` and `css-what`. Check `npm audit` before removing them.

## Interface conventions

- Colours come from the tokens in `globals.css`. Set both light and dark values.
- Surfaces use `glass`, `raised`, `raised-sm` or `pressed`. Buttons use `btn` and `btn-primary`.
- Form inputs use `Field`, which links labels and errors.
- Touch targets are at least 44 pixels. Nothing may scroll sideways at 360 pixels.
- Check 360, 768 and 1280 pixels in both themes.
- Animate only `transform` and `opacity`. Support reduced motion, and give looping motion a pause button.
- Write short, plain labels. Say clearly when an action opens HRTC.

## Common changes

**HRTC changed a page**
1. Save the new HTML in `tests/fixtures`, with personal data, IP addresses and session IDs removed.
2. Update the test and watch it fail.
3. Fix the parser.
4. Check the live page through the app.

**Add an API route**
1. Add the HRTC call to `client.ts` and a parser.
2. Validate input with Zod and wrap the handler in `respond()`.
3. Use `scope: "lookup"` and `no-store` for anything personal.
4. Add tests and update the API table in the README.

**Change a TTL**
1. Edit the policy in `client.ts`.
2. Update the README table.
3. Check the route's `Cache-Control`, which adds CDN time on top.

## Not yet proven

- Parsing a paid ticket. The fixture is based on HRTC's pre-payment page.
- HRTC's one-time code and cancellation screens after the first form.
- Child fares, sleeper decks and whole-vehicle layouts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
