# API reference (Phase 2)

Base URL `http://localhost:4000/api`. JSON in/out. Auth: `Authorization: Bearer <jwt>`.
Errors always look like `{ "error": { "code": "SOME_CODE", "message": "..." } }`.

| Status | Meaning |
|---|---|
| 400 | `VALIDATION_ERROR`, `BAD_JSON` |
| 401 | `UNAUTHORIZED` (missing/invalid/expired token, bad login) |
| 403 | `FORBIDDEN` (wrong role) |
| 404 | `NOT_FOUND` (also returned for **someone else's booking**, so existence isn't leaked) |
| 409 | state/conflict, see codes below |
| 500 | `INTERNAL` (no details leaked) |

## Auth & profile
| Method & path | Role | Body → Response |
|---|---|---|
| POST `/auth/register` | public | `{name,email,password(min 8)}` → 201 `{token,user}`; creates user + car (`"<FirstName>'s Car"`), role always USER. 409 `EMAIL_TAKEN` |
| POST `/auth/login` | public | `{email,password}` → `{token,user}`; 401 on bad credentials |
| GET `/auth/me` | any | → `{user:{id,name,email,role,createdAt,car}}` |
| POST `/auth/logout` | any | → 204. JWT is stateless: **client discards the token**; it is not revoked server-side |
| GET/PATCH `/users/me` | any | PATCH `{name}` only (any other field → 400). Default-named car follows the rename |
| GET/PATCH `/cars/me` | any | PATCH `{name}`. There is no car id in any user route, so other users' cars are unreachable |

## Locations & spaces (any authenticated user)
- GET `/locations` → `{locations:[{id,code,name,address,latitude,longitude,isDemo,spaceCounts,total}]}`
- GET `/locations/map` → lightweight `{locations:[{id,code,name,latitude,longitude,isDemo,available,total}]}`
- GET `/locations/:id`, GET `/locations/:id/spaces` → `{spaces:[{id,locationId,spaceCode,status}]}`
- GET `/spaces/:id`

## Bookings (role USER)
- POST `/bookings` `{spaceId}` → 201 `{booking}`
  - 409 `USER_HAS_ACTIVE_BOOKING`, `SPACE_NOT_AVAILABLE` (occupied/closed/lost race), `ACTIVE_BOOKING_CONFLICT` (DB constraint backstop)
- GET `/bookings?status=ACTIVE|COMPLETED|CANCELLED` · GET `/bookings/:id` (own only)
- PATCH `/bookings/:id/cancel` — allowed when `elapsed <= 60 s` (60th second included). 409 `CANCEL_WINDOW_EXPIRED`, `BOOKING_NOT_ACTIVE`
- PATCH `/bookings/:id/complete` — allowed only when `elapsed > 60 s`. 409 `COMPLETE_TOO_EARLY`, `BOOKING_NOT_ACTIVE`

Booking object: `id,status,location{id,name},space{id,spaceCode},car{id,name},startedAt,endedAt,cancelledAt,elapsedSeconds,durationSeconds,canCancel,canComplete,secondsUntilCancelExpires,dailyRateAtBooking,billableDays,finalCost,estimatedCost,serverTime`.

Time rules: all from the **server clock**. Eligibility is compared in exact milliseconds (`cancel iff ms <= 60000`, `complete iff ms > 60000`, so there is no gap). On completion `durationSeconds = ceil(ms/1000)` (any started second counts), `billableDays = ceil(durationSeconds/86400)`, `finalCost = billableDays * dailyRateAtBooking` (integer EGP). Cancellation has no cost (`finalCost` stays `null`).

## Admin (role ADMIN; all under `/admin`)
GET `/dashboard` · `/locations` · `/locations/:id` · `/bookings` (`?status&userId&locationId&page&pageSize`) · `/bookings/active|completed|cancelled` · `/bookings/:id` · `/parking-activity` · `/transactions` (booking lifecycle + cost records, **not payments**) · `/users` · `/cars` · `/activity` (`?action&entityType&actorId&page&pageSize`) · `/simulation/status` (boundary stub)

PATCH `/admin/spaces/:id/close` — AVAILABLE → CLOSED. 409 `SPACE_OCCUPIED` (occupied or has an ACTIVE booking), `INVALID_STATUS_TRANSITION`
PATCH `/admin/spaces/:id/reopen` — CLOSED → AVAILABLE. 409 `INVALID_STATUS_TRANSITION`

Paged lists return `{items,total,page,pageSize}`.

## Socket.IO
Connect with `io(url, { auth: { token } })`. No/invalid token → connection refused (`unauthorized`).
Rooms are assigned **by the server** from the verified token: `user:<id>` (everyone), `spaces` (everyone), `admin` (ADMIN only). Clients may additionally `emit("location:subscribe", locationId)` / `location:unsubscribe` for public location rooms.

| Event | Rooms | Payload |
|---|---|---|
| `booking:created` / `booking:cancelled` / `booking:completed` | owner + `admin` | `{booking}` |
| `parking:space-status-updated` | `spaces`, `location:<id>`, `admin` | `{spaceId,locationId,status}` |
| `parking:space-closed` / `parking:space-reopened` | same | same |

Events are published **only after the DB transaction commits**; failed operations publish nothing.
Sockets are notifications, never the source of truth. **On every (re)connect, clients must refetch REST data** (`/bookings`, `/locations`, ...) because events sent while disconnected are lost.
