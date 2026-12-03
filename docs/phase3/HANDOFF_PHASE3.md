# Phase 3 — User Client Handoff

Branch: `phase-3-user-client` (fork `YMA0G0/parking-booking-system`, based on `main` @ `20a8aed`).
Scope delivered: the complete mobile-first User Client against the real Express/Prisma/SQLite API and
authenticated Socket.IO server. Admin Dashboard and Simulation were not implemented; their existing
routes/pages remain Phase 4 stubs.

## 1. Pages implemented

| Page | Route | Status |
|---|---|---|
| Login | `/login` | ✅ Invalid-credential message, session-expired notice, pending state, `from` redirect. |
| Register | `/register` | ✅ Name/email/password only; no role field; server creates USER + one car. |
| Parking locations | `/app/locations` | ✅ 5 demo locations, counts, total capacity, demo-data notice, loading/error/empty. |
| Map | `/app/map` | ✅ Leaflet + OSM, markers, marker summary, details link, missing-coordinate note, tile-error notice, text-list fallback. |
| Location details | `/app/locations/:locationId` | ✅ CSS-grid spaces, codes + text statuses, only AVAILABLE selectable, inline confirmation. |
| Active booking | `/app/active` | ✅ Reference, location, space, car, start, corrected elapsed, phase, estimated cost, server-gated cancel/complete, dialogs, completion summary. |
| My bookings | `/app/bookings` | ✅ All/ACTIVE/COMPLETED/CANCELLED tabs and full history fields. |
| Profile / car | `/app/profile` | ✅ Name, email, role, one car; name and car-name edits only. |
| Admin stubs | `/admin/*` | Unchanged; USER is redirected to `/app/locations`. |

## 2. Components created

- Shared foundation: `shared/api.ts` (bearer token, error envelope, 401 hook), `types.ts`, `ui.tsx`
  (`StatusBadge`, `LoadingState`, `ErrorState`, `EmptyState`, `Notice`, `TextField`, `Button`),
  `format.ts`, `errors.ts`, `leaflet.ts` (Vite-safe marker assets).
- Auth/layout: `AuthContext.tsx`, `RouteGuards.tsx` (`RoleRoute`, `GuestRoute`), `UserLayout.tsx`
  (header + 56 px five-item bottom navigation + 44 px logout).
- Data/realtime: `lib/query.ts` (key factory, stale times), `lib/socket.ts` (authenticated singleton,
  status listeners), `features/realtime/RealtimeSync.tsx` (six events → coalesced invalidation,
  reconnect refetch).
- Locations/map: `LocationCard.tsx`, `locationDetailsPath.ts`, map coordinate validation, raw-Leaflet
  `MapCanvas` with markers/tooltips.
- Booking create: `SpaceGrid.tsx`, `BookingConfirmation.tsx`, `useCreateBooking.ts`, `booking-error.ts`
  (backend re-verify, in-flight guard, conflict/active-booking/no-car handling).
- Active booking: `ActiveBookingPage.tsx`, `useActiveBookingClock.ts`, `phase.ts` (60 000 ms inclusive).
- History/profile: `BookingCard.tsx`, `useLiveElapsedSeconds.ts`, `EditNameForm.tsx`, `EditCarForm.tsx`.

## 3. API endpoints consumed

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Register; server creates one car; role cannot be chosen. |
| POST | `/auth/login` | Login. |
| GET | `/auth/me` | Session bootstrap after refresh. |
| POST | `/auth/logout` | Acknowledge then clear local session/socket. |
| GET / PATCH | `/users/me` | Profile read / name update. |
| GET / PATCH | `/cars/me` | Car read / single-car rename. |
| GET | `/locations` | List with counts. |
| GET | `/locations/map` | Map coordinates and availability. |
| GET | `/locations/:id` | Location header/counts. |
| GET | `/locations/:id/spaces` | Space grid. |
| GET | `/spaces/:id` | Pre-submit status re-verification. |
| POST | `/bookings` | Create immediate booking. |
| GET | `/bookings?status=` | History and active-booking lookup. |
| PATCH | `/bookings/:id/cancel` | Cancel inside the server window. |
| PATCH | `/bookings/:id/complete` | Complete / retrieve car. |

## 4. Socket events consumed

All handlers only invalidate/refetch REST data; payloads are never read into state or the cache.

| Event | Result |
|---|---|
| `booking:created` | Invalidate `["bookings"]`, `["locations"]`. |
| `booking:cancelled` | Invalidate `["bookings"]`, `["locations"]`. |
| `booking:completed` | Invalidate `["bookings"]`, `["locations"]`. |
| `parking:space-status-updated` | Invalidate `["locations"]`. |
| `parking:space-closed` | Invalidate `["locations"]`. |
| `parking:space-reopened` | Invalidate `["locations"]`. |
| reconnect (`connect`) | Invalidate `["locations"]`, `["bookings"]`, `["me"]`. |

Duplicate/out-of-order safety: 150 ms coalescing per query prefix, no payload-derived state, and a full
REST refetch after reconnect.

## 5. Tests executed and actual results

Commands were run from the repository root subdirectories on 2026-12-03.

```text
$ cd client && npx vitest run
Test Files  12 passed (12)
     Tests  78 passed (78)
  Duration  1.55s

$ cd server && npm test
Test Files  5 passed (5)
     Tests  55 passed (55)
  Duration  17.57s
```

```text
$ cd client && npm run e2e:phase3
PASS register a returns 201
PASS register a ignores client role
...
PASS second user gets a space conflict
PASS A sees B's space-status event for the location
PASS existing active booking is rejected
PASS invalid token returns 401
PASS COMPLETED filter only returns completed
PASS CANCELLED filter includes the cancelled booking
E2E: ALL CHECKS PASSED
```

The integration script (real backend + DB + Socket.IO) covered: registration ignores client `role` and
creates one car; 5 locations/10 spaces; socket connection; booking → ACTIVE → cancel within 60 s with
availability restored; 61.5 s wait → server allows complete and refuses cancel → completion with
`durationSeconds`, `billableDays=1`, `dailyRateAtBooking=10`, `finalCost=10`; `booking:created`,
`booking:cancelled`, `booking:completed`; second-user live space event; same-space conflict; existing
active-booking rejection; invalid token 401; history filters.

Browser verification against the real stack (local Chromium):
- Logged in through the form, refreshed (session persisted), logged out, and logged back in.
- Guest `/app/bookings` → `/login`; login then returned to `/app/bookings`; USER `/admin` → `/app/locations`.
- Invalid stored token → `/login`, token cleared, "Your session has expired" shown.
- Selected a space, confirmed, landed on the active page; cancel dialog → confirmed → cancellation notice,
  empty state, and API-verified restored AVAILABLE status.
- Completed a >60 s booking → summary with start/end/duration/billable days/daily rate/final cost.
- Map: 5 markers, marker click opened the summary and details link.
- Live update: another user booked S06 → grid changed to Occupied and counts 5/6 → 4/6 without reload.
- Reconnect: browser offline, S07 booked by another user, browser online → S07 Occupied, counts 3/7,
  reconnect indicator disappeared (~3.6 s).
- 42 route × width checks (320/360/375/390/414/768/1024 px): zero horizontal overflow.
- Axe (WCAG 2 A/AA) on locations, map, details, active, active+dialog, bookings, profile, login,
  register: zero violations.
- 44 px targets: all app controls, Leaflet zoom controls, back link, and attribution links measured ≥44 px.
- Keyboard: every Tab stop had a visible 3 px `:focus-visible` outline; dialog received focus, Tab reached
  its actions, Escape dismissed it.
- `prefers-reduced-motion: reduce` left no animation/transition above 0.01 s.

## 6. Build status

```text
$ cd client && npx tsc --noEmit -p tsconfig.json
exit 0

$ cd client && npx eslint src
✖ 3 problems (0 errors, 3 warnings)   # react-refresh only-export-components warnings in AuthContext.tsx/ui.tsx

$ cd client && npm run build
✓ 152 modules transformed.
dist/assets/index-41OZluL1.css   24.15 kB │ gzip: 8.68 kB
dist/assets/index-VBRQidqs.js   443.92 kB │ gzip: 139.84 kB
✓ built in 799ms
```

## 7. Known UI/API limitations

- JWT is kept in `localStorage` (`parking_token`) per the implemented contract; no httpOnly cookie,
  refresh token, or server-side revocation. Logout clears client state and disconnects the socket, but a
  copied token remains valid until expiry (`JWT_EXPIRES_IN`, 12 h default).
- Only name and car name are editable; email/password/role are read-only. One car per user.
- Booking terms display the configured 10 EGP/day rate as required; there is no admin UI to change it.
- Map tiles depend on OpenStreetMap; tile failures show a notice and the accessible location list remains.
- The browser checks were run in headless Chromium; no real touch-device testing was performed (target
  sizes and responsive widths were measured programmatically).
- E2E users/bookings are intentionally left in the dev DB; run the script only against disposable data.

## 8. Backend changes made

No behavior changes. Two baseline-enabling changes:

1. `server/src/modules/bookings/bookings.service.ts` — replaced an invalid `as const` where-object with
   `Prisma.BookingWhereInput` so `tsc` passes; query semantics unchanged.
2. `server/package.json` / `client/package.json` — recorded `allowScripts` for bcrypt/esbuild/Prisma so
   fresh npm installs produce working binaries (ignored by older npm).

The backend test suite stayed at **55/55**.

## 9. Exact remaining work for Phase 4

1. Admin layout/navigation: replace the stub pages with Overview, Spaces, Bookings, Activity, Simulation.
2. Overview: real counts (locations, spaces by status, active bookings, revenue) from admin APIs.
3. Spaces: list/filter by location, close/reopen with transition rules, confirmation dialogs, optimistic
   refetch; verify `parking:space-closed`/`reopened` updates user grids.
4. Bookings: paginated monitoring list, status filters, booking detail, no private overexposure.
5. Users/cars/activity: read-only lists and activity log with timestamps/actors.
6. Simulation: in-memory only, never writes bookings; start/stop/reset controls and a clearly labelled
   simulation feed; ensure it cannot mutate real bookings.
7. Admin route tests for USER→403/redirect and ADMIN access; realtime admin-room events.
8. Keep the Phase 3 user client untouched except for integration fixes.

## 10. Acceptance checklist

| Item | Status | Evidence |
|---|---|---|
| Registration creates user + 1 car, no ADMIN choice | ✅ | E2E `register ignores client role`, `/auth/me` car; form has no role field. |
| Login errors | ✅ | Invalid credentials test + browser message. |
| Persistence across refresh | ✅ | Browser reload stayed on `/app/locations`; auth test. |
| Logout + socket disconnect | ✅ | Browser logout → `/login`, token null; `auth.test` asserts `disconnectSocket`. |
| Guest / USER route protection | ✅ | Browser guest → `/login`; USER `/admin` → `/app/locations`; guard tests. |
| Expired token handling | ✅ | Browser invalid token → login + expired notice + cleared token. |
| 5 demo locations + demo notice | ✅ | Locations page/browser; notice component; API 5 locations. |
| Leaflet/OSM markers/summary/link | ✅ | 5 markers, click summary, `View spaces` link; tile-error handling. |
| CSS Grid spaces, colours + labels | ✅ | `SpaceGrid`; browser S01–S10 with Available/Occupied text. |
| Only AVAILABLE selectable | ✅ | Disabled occupied/closed cells + test. |
| Backend re-verify before booking | ✅ | `useCreateBooking` calls `/spaces/:id`; tests. |
| Confirmation content | ✅ | Location, space, car, starts immediately, 10 EGP/24 h, billing begins. |
| Duplicate-submit guard | ✅ | Synchronous ref + `isPending`; double-click test submits once. |
| Conflict handling | ✅ | Refetch grid, "no longer available", server message; test. |
| Existing-active-booking error | ✅ | Server code mapped + link to active booking; test. |
| Active booking screen fields | ✅ | Browser reference/location/space/car/start/elapsed/phase/cost. |
| 60 s phase boundary inclusive | ✅ | `phase.test` 0 / 60 000 / 60 001 ms; clock skew test. |
| Cancel flow | ✅ | Browser cancel → notice + empty state; availability restored via API. |
| Complete flow + cost summary | ✅ | Browser completion summary; E2E fields. |
| History tabs/filters | ✅ | Browser and 12 tests; API filters verified. |
| Profile/car (one car) | ✅ | Browser profile; name/car edit forms; 7 tests. |
| Six socket events | ✅ | Parameterized tests for each event; browser live grid/events. |
| Reconnect refetch | ✅ | Offline/online browser test updated S07 and counts in 3.6 s. |
| Dup/out-of-order safe | ✅ | Coalescing test; payloads never cached; refetch truth. |
| Loading/error/empty everywhere | ✅ | Each data page has all three; retry buttons tested. |
| Responsive, no overflow | ✅ | 42 route × width combinations at 320–1024 px. |
| Accessibility | ✅ | Axe 0 violations, visible focus, 44 px targets, labels, reduced motion. |
| Tests green | ✅ | Client 78/78, backend 55/55. |
| Build green | ✅ | `tsc` exit 0, `vite build` success. |
| Docs updated | ✅ | `README.md`, this file, `USER_CLIENT.md`, `CONTRACTS.md`. |
