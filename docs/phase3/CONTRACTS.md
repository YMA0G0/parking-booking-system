# Phase 3 — Shared contracts (single source of truth)

All values below were verified against the running backend on 2026-12-03 (see `BASELINE.md`) and the
source in `server/src`. Subagents must treat this file as authoritative and must not invent endpoints,
payloads, or socket events.

Base URL in dev: `/api` (Vite proxies to `http://localhost:4000`). Content type: JSON.
Every error response is `{ "error": { "code": string, "message": string } }`.

## 1. Auth contract

| Item | Value |
|---|---|
| Token | JWT signed with `JWT_SECRET`, payload `{sub:userId, role, iat, exp}`, `JWT_EXPIRES_IN=12h` by default |
| Transport | `Authorization: Bearer <token>` header on every authenticated request |
| Storage | `localStorage` key `parking_token` — this is the **implemented** strategy (no httpOnly cookie). The API client in `client/src/shared/api.ts` is the only place that reads/writes it |
| Expiry / invalid | 401 `{code:"UNAUTHORIZED", message:"Authentication required" \| "Invalid or expired token"}`. The client clears the session and sends the user to `/login` with a "session expired" message |
| Register | Public. Body `{name, email, password}` (password min 8, max 100; email lowercased). Returns **201** `{token, user:{id,name,email,role}}`. Server ignores/rejects `role` — registration always creates `USER`; a car named `"<FirstName>'s Car"` is created in the same transaction |
| Login | Public. Body `{email,password}` → `200 {token,user}`; wrong credentials → `401 UNAUTHORIZED` "Invalid email or password" |
| Logout | `POST /auth/logout` (auth) → `204`. Stateless JWT: the client must discard the token and disconnect the socket |
| Bootstrap | On page load, if a token exists, call `GET /auth/me`; 401 → clear token, show login with "session expired" |
| Roles | `USER` \| `ADMIN`. Frontend guards are UX only; the backend enforces with `requireAuth` + `requireRole`. A USER calling any `/api/admin/*` route gets 403 |

## 2. Endpoints the User Client consumes

### Auth & profile
| Method | Path | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | public | `{name,email,password}` | 201 `{token,user}` | 400 `VALIDATION_ERROR`, 409 `EMAIL_TAKEN` |
| POST | `/auth/login` | public | `{email,password}` | 200 `{token,user}` | 400 `VALIDATION_ERROR`, 401 `UNAUTHORIZED` |
| GET | `/auth/me` | any | — | 200 `{user}` | 401 |
| POST | `/auth/logout` | any | — | 204 | 401 |
| GET | `/users/me` | any | — | 200 `{user}` | 401 |
| PATCH | `/users/me` | any | `{name}` strictly (extra fields → 400) | 200 `{user}` | 400, 401 |
| GET | `/cars/me` | any | — | 200 `{car:{id,name}}` | 401, 404 |
| PATCH | `/cars/me` | any | `{name}` strictly | 200 `{car}` | 400, 401, 404 |

`user` (`GET /auth/me` and `PATCH /users/me`): `{id, name, email, role, createdAt, car:{id,name}|null}`.
`POST /auth/register` / `POST /auth/login` return `{id,name,email,role}` only — the client then calls
`GET /auth/me` to obtain `car` (existing `AuthContext.finish` already does this).
Never display `id`, `passwordHash`, or tokens in the UI.

### Locations & spaces (any authenticated user)
| Method | Path | Success shape |
|---|---|---|
| GET | `/locations` | `{locations: Location[]}` ordered by `code` |
| GET | `/locations/map` | `{locations: MapLocation[]}` |
| GET | `/locations/:id` | `{location: Location}` |
| GET | `/locations/:id/spaces` | `{spaces: Space[]}` ordered by `spaceCode` |
| GET | `/spaces/:id` | `{space: Space & {location:{id,name,code}}}` |

```ts
type SpaceStatus = "AVAILABLE" | "OCCUPIED" | "CLOSED";
interface Location {
  id: string; code: string; name: string; address: string;
  latitude: number; longitude: number; isDemo: boolean;
  spaceCounts: { AVAILABLE: number; OCCUPIED: number; CLOSED: number };
  total: number;
}
interface MapLocation { id: string; code: string; name: string; latitude: number; longitude: number; isDemo: boolean; available: number; total: number }
interface Space { id: string; locationId: string; spaceCode: string; status: SpaceStatus }
```

All five demo locations have non-zero coordinates and `isDemo: true`; addresses are placeholders. The UI
must show a "demonstration data" notice.

### Bookings (role USER only — ADMIN gets 403)
| Method | Path | Request | Success | Errors |
|---|---|---|---|---|
| POST | `/bookings` | `{spaceId}` strictly | 201 `{booking}` | 404 `NOT_FOUND`; 409 `USER_HAS_ACTIVE_BOOKING`, `SPACE_NOT_AVAILABLE`, `ACTIVE_BOOKING_CONFLICT`, `NO_CAR`; 403 for ADMIN |
| GET | `/bookings?status=ACTIVE\|COMPLETED\|CANCELLED` | — | 200 `{bookings: Booking[]}` newest first; invalid/absent status = all | 401 |
| GET | `/bookings/:id` | — | 200 `{booking}` | 404 for someone else's booking |
| PATCH | `/bookings/:id/cancel` | — | 200 `{booking}` | 409 `CANCEL_WINDOW_EXPIRED`, `BOOKING_NOT_ACTIVE`; 404 |
| PATCH | `/bookings/:id/complete` | — | 200 `{booking}` | 409 `COMPLETE_TOO_EARLY`, `BOOKING_NOT_ACTIVE`; 404 |

```ts
type BookingStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";
interface Booking {
  id: string; status: BookingStatus;
  location: { id: string; name: string };      // name snapshot
  space: { id: string; spaceCode: string };    // code snapshot
  car: { id: string; name: string };           // name snapshot
  startedAt: string; endedAt: string | null; cancelledAt: string | null;
  elapsedSeconds: number;                      // floor((endRef - startedAt)/1000)
  durationSeconds: number | null;              // set on completion (ceil)
  canCancel: boolean; canComplete: boolean;    // server decision, ACTIVE only
  secondsUntilCancelExpires: number;           // ceil, 0 when not cancellable
  dailyRateAtBooking: number;                  // EGP snapshot
  billableDays: number | null;
  finalCost: number | null;                    // null while ACTIVE and for CANCELLED
  estimatedCost: number | null;                // ACTIVE only, >= 1 day
  serverTime: string;                          // ISO now from the server clock
}
```

Rules (server-authoritative): cancel allowed iff `elapsedMs <= 60000` (60th second included); complete
allowed iff `elapsedMs > 60000`; on completion `durationSeconds = ceil(ms/1000)`,
`billableDays = ceil(durationSeconds/86400)`, `finalCost = billableDays * dailyRateAtBooking`.
UI phases are **derived** (never persisted): `HeadingToSpace` for elapsed ≤ 60 s, `Parked` for > 60 s.
The DB status stays `ACTIVE` until cancel/complete.

## 3. Socket contract

- URL: same origin (Vite proxies `/socket.io` to :4000). Connect: `io("/", { auth: { token } })`.
- Handshake: server verifies the JWT; missing/invalid → `connect_error` with message `unauthorized`.
- Server-assigned rooms: `user:<id>` (everyone), `spaces` (everyone), `admin` (ADMIN only).
  Client may emit `location:subscribe` / `location:unsubscribe` with a location id (public room).
- Reconnect: automatic (`socket.io-client` default); **on every `connect`, refetch all relevant REST data**.

| Event | Rooms | Payload |
|---|---|---|
| `booking:created` | owner + `admin` | `{ booking: Booking }` |
| `booking:cancelled` | owner + `admin` | `{ booking: Booking }` |
| `booking:completed` | owner + `admin` | `{ booking: Booking }` |
| `parking:space-status-updated` | `spaces`, `location:<id>`, `admin` | `{ spaceId, locationId, status }` |
| `parking:space-closed` | same | `{ spaceId, locationId, status:"CLOSED" }` |
| `parking:space-reopened` | same | `{ spaceId, locationId, status:"AVAILABLE" }` |

Events are published only after commit and may be missed while disconnected. They are notifications,
not truth: handlers only **invalidate/refetch** queries. Never render a booking from a socket payload
of an event the user does not own; never write socket data into the cache as authoritative. Handlers
must be idempotent and safe under duplicates/out-of-order delivery (coalesce refetches; if a timestamp
is present compare it, otherwise refetch).

## 4. Existing frontend modules to reuse

| Path | Reuse |
|---|---|
| `client/src/shared/api.ts` | THE API client: attaches the bearer token, parses the error envelope, throws `ApiError`; `tokenStore`; 401 hook. Extend, don't fork |
| `client/src/shared/types.ts` | Shared DTO/union types |
| `client/src/app/App.tsx` | Router (all Phase 3 routes already registered) |
| `client/src/features/auth/AuthContext.tsx` | Auth state (`user`, `loading`, `login`, `register`, `logout`, `sessionExpired`) |
| `client/src/guards/RouteGuards.tsx` | `RoleRoute`, `GuestRoute` |
| `client/src/layouts/UserLayout.tsx` | Mobile-first shell + 5-item navigation |
| `client/src/shared/ui.tsx` | `LoadingState`, `ErrorState`, `EmptyState`, `StatusBadge`, `TextField` |
| `client/src/shared/format.ts` | EGP, duration, datetime formatters |
| `client/src/shared/leaflet.ts` | Leaflet default marker icon fix for Vite |
| `client/src/api/*.ts` | Typed endpoint functions per domain |
| `client/src/lib/query.ts` | `queryClient`, `queryKeys` |
| `client/src/lib/socket.ts` | Socket singleton (`connectSocket`, `disconnectSocket`, `onSocket`, `onSocketConnect`, `onSocketStatus`) |
| `client/src/test/utils.tsx` | `renderWithProviders`, `mockFetch`/`jsonResponse`, `makeBooking` fixtures for tests |
| `client/src/app/styles.css` | Design tokens + components. Extend; do not add a second styling system |

Old Phase 1 `client/src/features/user/UserPages.tsx` is replaced by the new pages and deleted. Admin
pages/layout stay untouched (Phase 4).

## 5. Ownership map (Wave 1, no overlap)

| Owner | Files (create/edit) |
|---|---|
| **Lead (done in Wave 0)** | `client/src/shared/{api,types,ui,format,leaflet}.ts(x)`, `client/src/api/**`, `client/src/lib/{query,socket}.ts`, `client/src/app/App.tsx`, `client/src/app/styles.css`, `client/src/features/auth/AuthContext.tsx` (skeleton), `client/src/guards/RouteGuards.tsx` (skeleton), `client/src/layouts/UserLayout.tsx` (skeleton), `client/src/main.tsx`, `client/src/test/**`, `client/vite.config.ts`, `client/eslint.config.js`, `client/package.json`, `client/tsconfig.json`, `docs/phase3/{MD_INVENTORY,BASELINE,CONTRACTS}.md` |
| **A — auth-and-layout** | `client/src/features/auth/**` (incl. `AuthContext.tsx`), `client/src/pages/LoginPage.tsx`, `client/src/pages/RegisterPage.tsx`, `client/src/layouts/UserLayout.tsx`, `client/src/guards/RouteGuards.tsx`, `client/src/features/layout/**` |
| **B — locations-and-map** | `client/src/pages/LocationsPage.tsx`, `client/src/pages/MapPage.tsx`, `client/src/features/locations/**`, `client/src/features/map/**` |
| **C — location-details-and-booking-create** | `client/src/pages/LocationDetailsPage.tsx`, `client/src/features/spaces/**`, `client/src/features/booking-create/**` |
| **D — active-booking-cancel-complete** | `client/src/pages/ActiveBookingPage.tsx`, `client/src/features/active-booking/**` |
| **E — history-and-profile** | `client/src/pages/MyBookingsPage.tsx`, `client/src/pages/ProfilePage.tsx`, `client/src/features/history/**`, `client/src/features/profile/**` |
| **F — realtime-socket** | `client/src/lib/socket.ts`, `client/src/features/realtime/**`, `client/src/features/auth/AuthContext.tsx` (only the socket connect/disconnect calls, coordinated with A via `REQUESTS.md` if A changes it) |
| **G — backend-gap-fixer** | **Not spawned: no backend gaps found** (see §7) |
| **H — integration-and-e2e (Wave 2)** | `client/scripts/e2e-phase3.mjs` (run with `npm run e2e:phase3`), `docs/phase3/USER_CLIENT.md`; may edit any file to integrate |
| **I — a11y-responsive-audit (Wave 2)** | any frontend file, one file at a time; commits frequently |
| **J — reviewer (Wave 3)** | read-only |
| **K — docs (Wave 3)** | `README.md`, `docs/**` (except other agents' in-flight files) |

Cross-file needs go to `docs/phase3/REQUESTS.md` with agent name, file, exact change, reason.
Each agent owns its `*.test.tsx` files colocated beside its feature folders and its page tests.

## 6. Shared conventions

### API client usage
```ts
import { api } from "../shared/api";
const { locations } = await api.get<{ locations: Location[] }>("/locations");
// or the typed modules: import { locationsApi } from "../api/locations";
```
`api` is a small object with `get/post/patch/del`; it throws `ApiError {status, code, message}`
(`code` = backend error code, or `"NETWORK"` for a failed fetch, or `"ERROR"`). Never call raw `fetch`.

### Query keys (`client/src/lib/query.ts`)
```ts
queryKeys = {
  me, locations, mapLocations, location(id), spaces(locationId),
  bookings, bookingList(status|undefined), activeBooking, booking(id), car,
}
```
Invalidate by prefix: `queryClient.invalidateQueries({ queryKey: queryKeys.locations })` also refreshes
`location(id)`/`spaces(id)` (all start with `"locations"`). Use
`queryKeys.bookings = ["bookings"]` as the prefix for every booking query.
Stale times: locations/spaces 15 s, active booking 5 s, history 30 s, profile 60 s.

### Error → message mapping (`client/src/shared/errors.ts`)
`errorMessage(err)` returns a user-facing message:
- `NETWORK` → "Can't reach the server. Check your connection and try again."
- `UNAUTHORIZED` → "Your session has expired. Please log in again." (the 401 hook also clears the session)
- `EMAIL_TAKEN` → "An account with this email already exists."
- `USER_HAS_ACTIVE_BOOKING` → "You already have an active booking. Complete or cancel it first."
- `SPACE_NOT_AVAILABLE` / `ACTIVE_BOOKING_CONFLICT` → "This space is no longer available."
- `CANCEL_WINDOW_EXPIRED` → "Cancellation is only allowed in the first 60 seconds."
- `COMPLETE_TOO_EARLY` → "You can retrieve your car after the first 60 seconds."
- `BOOKING_NOT_ACTIVE` → "This booking is no longer active."
- `NOT_FOUND` → "Not found."
- `VALIDATION_ERROR`/`BAD_REQUEST`/`BAD_JSON` → the server message (it names the field).
- `FORBIDDEN` → "You don't have permission to do that."
- `INTERNAL`/unknown → "Something went wrong. Please try again."

Always show the **actual server message** for rejections (`ApiError.message`) after the friendly mapping
(the server message is authoritative).

### Status tokens + labels (in `styles.css`)
| Status | Class | Colour token | Text label (always rendered) |
|---|---|---|---|
| AVAILABLE | `.status--available` | green `--ok-fg/--ok-bg` | "Available" |
| OCCUPIED | `.status--occupied` | red `--danger-fg/--danger-bg` | "Occupied" |
| CLOSED | `.status--closed` | gray `--muted-fg/--muted-bg` | "Closed" |
| ACTIVE | `.status--active` | blue | "Active" |
| COMPLETED | `.status--completed` | green | "Completed" |
| CANCELLED | `.status--cancelled` | gray | "Cancelled" |

Colour is never the only signal. Buttons: `.btn`, `.btn--primary`, `.btn--danger`, `.btn--ghost`;
fields: `.field`, `.field__label`, `.field__input`, `.field__error`; layout: `.page`, `.page__title`,
`.card`, `.stack`, `.toolbar`, `.notice`. Minimum touch target 44×44 px.

### Formatters (`client/src/shared/format.ts`)
`formatEgp(10)` → `"10 EGP"`; `formatDuration(seconds)` → `"1h 2m 3s"` / `"45s"` / `"2h"`;
`formatDateTime(iso)` → locale date + time (`en-GB` style, deterministic); `formatTime(iso)` → `HH:MM:SS`.
Use these, not ad-hoc `toLocaleString`.

### Data fetching
TanStack Query only (`useQuery`/`useMutation`), with the shared `queryClient`; no ad-hoc `useEffect`
fetching in new code. Mutations invalidate the relevant keys. Loading/error/empty states are mandatory
on every server-data page (`LoadingState`, `ErrorState` with Retry, `EmptyState`).

### Testing
`client/src/test/utils.tsx` provides `renderWithProviders(ui, {route})` (Router + QueryClient with
retries off), `mockFetch(handler)` and `jsonResponse(status, body)`. Mock **only** at the `fetch`
boundary. Use `@testing-library/react` + `user-event`; assertions on visible text/roles. No snapshot
tests of implementation details.

## 7. Gaps (backend vs. Phase 3 spec)

**None.** Every endpoint/field Phase 3 needs already exists and was exercised with curl:
auth register/login/me/logout, profile name update, car read/rename, locations list/detail/map/spaces,
booking create/list/get/cancel/complete, all six socket events, server-authoritative eligibility,
`serverTime` for skew correction, saved rate snapshots, demo flag. Agent G is therefore **not spawned**.

Two non-backend gaps were fixed in Wave 0:
1. Client had no test runner/linter → vitest + jsdom + Testing Library + ESLint added and wired into
   `npm test` / `npm run lint`.
2. Client had no data-fetching/caching layer → `@tanstack/react-query` added with shared `queryClient`.

Documented limitations (chosen, not faked):
- JWT is stored in `localStorage` (the implemented strategy). Logout is client-side; the token stays
  valid server-side until expiry. The UI still calls `POST /auth/logout` and clears local state.
- The backend has no endpoint to change email/password/role; the Profile page only edits name (and car
  name, which has its own endpoint).
- Admin pages are Phase 4 and remain stubs.
