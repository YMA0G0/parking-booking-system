# Phase 3 — User Client

Mobile-first React client for the parking booking flow. It talks only to the real Express/Prisma API and
Socket.IO server; there is no mock data in operational paths.

## Routes and pages

| Route | Page | Purpose |
|---|---|---|
| `/login` | `LoginPage` | Email/password login; invalid credentials show the server message; expired sessions show a notice. |
| `/register` | `RegisterPage` | Name/email/password only. The server always creates a `USER` and exactly one car; no role selector exists. |
| `/app/locations` | `LocationsPage` | Five demo locations with name, code, address, available/occupied/closed counts, and total capacity. |
| `/app/locations/:locationId` | `LocationDetailsPage` | CSS-grid space picker plus inline booking confirmation. |
| `/app/map` | `MapPage` | Leaflet + OpenStreetMap markers, selected-marker summary, link to details, and an accessible text list of every location. |
| `/app/active` | `ActiveBookingPage` | Active booking details, corrected elapsed clock, server-gated cancel/complete actions, dialogs, and completion summary. |
| `/app/bookings` | `MyBookingsPage` | History with All/ACTIVE/COMPLETED/CANCELLED tabs. |
| `/app/profile` | `ProfilePage` | Name, email, role, car name, and the two supported edits (name, car name). |
| `/app` | redirect | Sends users to `/app/locations`. |
| `/admin/*` | existing stubs | Phase 4; USERs are redirected to `/app/locations`. |

`GuestRoute` keeps authenticated users out of login/register. `RoleRoute` blocks guests and enforces
USER/ADMIN separation. The backend remains the authorization boundary.

## Components and feature modules

- `features/auth/AuthContext.tsx` — session bootstrap (`GET /auth/me`), login/register, logout, socket lifecycle,
  global 401 handling, and profile cache updates.
- `features/realtime/RealtimeSync.tsx` — single socket→query-cache bridge mounted at `/app`; invalidates after a
  150 ms coalescing window and refetches on reconnect.
- `features/locations/LocationCard.tsx` — location counts and demo-data notice.
- `features/spaces/SpaceGrid.tsx` — CSS-grid cells with code + text status; only AVAILABLE cells are enabled.
- `features/booking-create/BookingConfirmation.tsx` + `useCreateBooking.ts` — car/terms confirmation, backend
  re-verification, duplicate-submit guard, conflict/active-booking handling.
- `features/active-booking/useActiveBookingClock.ts` + `phase.ts` — server-skew-corrected clock; pure
  `HeadingToSpace`/`Parked` derivation (60 000 ms inclusive).
- `features/history/BookingCard.tsx` + `useLiveElapsedSeconds.ts` — history fields and a smooth tick for ACTIVE rows.
- `features/profile/EditNameForm.tsx` + `EditCarForm.tsx` — separate labelled forms for the only supported updates.
- `shared/{api,types,ui,format,errors,leaflet}.ts(x)` — API client/token store, DTOs, accessible primitives,
  EGP/duration/datetime formatting, error mapping, and Leaflet marker asset fix.
- `lib/{query,socket}.ts` — query-key factory/stale times and the single authenticated socket.

## API endpoints consumed

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create user + car; returns token and public user. |
| POST | `/auth/login` | Authenticate. |
| GET | `/auth/me` | Restore session after reload; includes car. |
| POST | `/auth/logout` | Server-side no-op acknowledgement; client then clears state and disconnects. |
| GET | `/users/me` | Profile data. |
| PATCH | `/users/me` | Update account name. |
| GET | `/cars/me` | Car fallback when the auth profile has no embedded car. |
| PATCH | `/cars/me` | Rename the single car. |
| GET | `/locations` | Location list with counts. |
| GET | `/locations/map` | Map locations with coordinates/availability. |
| GET | `/locations/:id` | Location header and counts. |
| GET | `/locations/:id/spaces` | Space grid. |
| GET | `/spaces/:id` | Pre-submit availability re-verification. |
| POST | `/bookings` | Create an immediate booking. |
| GET | `/bookings?status=` | History and ACTIVE lookup. |
| PATCH | `/bookings/:id/cancel` | Cancel inside the server window. |
| PATCH | `/bookings/:id/complete` | Retrieve car / complete. |

## Socket events consumed

Connection: same origin, `io("/", { auth: { token } })`. Events are notifications only; payloads are never
rendered or stored. All six events invalidate/refetch REST queries.

| Event | Result |
|---|---|
| `booking:created` | Invalidate `["bookings"]` and `["locations"]`. |
| `booking:cancelled` | Invalidate `["bookings"]` and `["locations"]`. |
| `booking:completed` | Invalidate `["bookings"]` and `["locations"]`. |
| `parking:space-status-updated` | Invalidate `["locations"]` (list, map, detail, spaces). |
| `parking:space-closed` | Invalidate `["locations"]`. |
| `parking:space-reopened` | Invalidate `["locations"]`. |

On every reconnect the bridge invalidates `["locations"]`, `["bookings"]`, and `["me"]`. Duplicate and
out-of-order events are safe because handlers only mark prefixes dirty; the debounce collapses bursts into
one refetch, and no event payload is treated as state.

## Environment and run

Requirements: Node 20+ (tested on Node 26), npm, and the seeded backend.

```bash
# from the repository root
npm install
npm run install:all
cp server/.env.example server/.env   # if not present; set JWT_SECRET and SEED_ADMIN_PASSWORD
npm run db:init                      # migrate + seed (5 locations × 10 spaces + admin)
npm run dev                          # server :4000, client :5173
```

The client has no environment variables of its own. Vite proxies `/api` and `/socket.io` to
`http://localhost:4000` (`client/vite.config.ts`). The token is stored in `localStorage` under
`parking_token` and sent as `Authorization: Bearer <token>`.

## Tests

```bash
# client unit/component tests (Vitest + jsdom + Testing Library)
cd client
npm test -- --run
npx tsc --noEmit -p tsconfig.json
npm run lint
npm run build

# backend regression suite (throw-away prisma/test.db)
cd ../server
npm test

# real-stack integration script (backend must be running with the seeded dev DB)
cd ../client
npm run e2e:phase3
```

`client/scripts/e2e-phase3.mjs` exercises register (including ignored `role`), locations/spaces, socket
connection, booking, cancel within 60 s with availability restoration, 61.5 s wait → complete with cost
summary, live availability for a second user, space conflict, existing-active-booking rejection, invalid
token, and history filters. It creates uniquely named users/bookings; run it against a disposable dev DB.

## Accessibility and responsive behavior

- Mobile-first; bottom navigation is a five-item grid with 56 px links; the header logout control is 44 px.
- 44 px minimum targets for app controls, Leaflet zoom controls, and map attribution links.
- Status is always text + colour (`AVAILABLE`/`OCCUPIED`/`CLOSED`, `ACTIVE`/`COMPLETED`/`CANCELLED`).
- Labelled inputs (`label`/`htmlFor`, `autocomplete`, `aria-describedby` for errors), `aria-pressed` space cells,
  accessible confirmation dialogs (`role="dialog"`, `aria-labelledby`, focus moved in, Escape dismisses),
  `role="status"` reconnect notice.
- `:focus-visible` outline on every control; `prefers-reduced-motion` disables animations/transitions.
- Verified with no horizontal overflow at 320, 360, 375, 390, 414, 768, and 1024 px across all pages.

## Known limitations

- JWT is stored in `localStorage`; there is no refresh token, token revocation, or httpOnly-cookie session.
  Logout is client-side; a copied token remains valid until `JWT_EXPIRES_IN`.
- Email, password, and role are read-only; the backend supports only name and car-name updates.
- Exactly one car per account; no multi-car management.
- Map tiles depend on OpenStreetMap availability; a tile error notice is shown and the text list remains usable.
- Admin dashboard/simulation are Phase 4 and remain stubs.
