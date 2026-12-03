# Parking Booking & Management System — Phases 1–3

> **Verification status (Phase 3):** backend **55/55 tests pass**, client **77/77 tests pass**, client lint
> **0 errors**, TypeScript typecheck **clean**, and the production build succeeds. The full real-stack
> integration script passes (see [`docs/phase3/USER_CLIENT.md`](docs/phase3/USER_CLIENT.md)).
> Phase 1/2 sections below are kept as the historical foundation record.

Local-first modular monolith: React + Vite (TypeScript) client, Express + Prisma + SQLite server,
JWT + bcrypt auth, Socket.IO, and Leaflet/OpenStreetMap. Phase 3 adds the complete mobile-first user client.

## Phase 3 — User Client

Pages: login, register, locations, map, location details/space grid, active booking (cancel/complete),
booking history, and profile/car. All data comes from the real API and database; Admin Dashboard and
Simulation remain Phase 4 stubs.

```bash
npm run dev          # server :4000 + client :5173
cd client && npm test -- --run && npm run build
cd ../server && npm test
cd ../client && npm run e2e:phase3   # real backend must be running
```

Full route/component/API/socket documentation: [`docs/phase3/USER_CLIENT.md`](docs/phase3/USER_CLIENT.md).
Phase 3 handoff and acceptance evidence: [`docs/phase3/HANDOFF_PHASE3.md`](docs/phase3/HANDOFF_PHASE3.md).

## Prerequisites
Node.js 20+ (written against 22) and npm. Prisma must be **>= 6.2** (SQLite enum support).

## Setup (exact steps)
```bash
# 1. install
npm install                  # root (concurrently)
npm run install:all          # server + client

# 2. configure
cp server/.env.example server/.env
#   edit server/.env: set JWT_SECRET (long random) and SEED_ADMIN_PASSWORD

# 3. create the initial migration, adding the DB-level constraints
cd server
npx prisma migrate dev --name init --create-only
#   Open the generated prisma/migrations/<timestamp>_init/migration.sql and APPEND the
#   contents of prisma/sql/active_booking_constraints.sql to the end of it.
npx prisma migrate dev       # applies it and generates the client
npx prisma db seed           # 5 locations, 50 spaces, admin account
cd ..

# 4. run
npm run dev                  # server :4000 + client :5173
```
Commit `server/prisma/migrations/` afterwards. After that, `npm run db:init` (migrate + seed) works on fresh clones.

## Verify (Phase 1 acceptance)
```bash
npm run verify:db                          # counts, indexes, FK check (PASS/FAIL)
(cd server && npx prisma db seed) && npm run verify:db   # re-seed: must still be 5/50
curl localhost:4000/api/health             # {"status":"ok","dailyRateEgp":10}
npm run typecheck --prefix server
npm run typecheck --prefix client
```
Manual: open http://localhost:5173, register a user (should land on `/app` and list 5 locations),
log in as the seed admin (should land on `/admin`). A USER token calling `GET /api/admin/ping` must return 403.

## Architecture
Modular monolith, one deployable backend. `server/src/modules/<name>/` holds each domain:
auth, users, cars, locations, spaces, bookings, pricing, admin, activity-logs, simulation, realtime.
Layers: routes → services → Prisma (`db/prisma.ts`). Cross-cutting: `middleware/` (auth, role, validation,
errors), `shared/` (constants, errors), `config/env.ts` (zod-validated env).
Client: `features/{auth,user,admin}`, separate `layouts/`, `guards/` (UX only; backend enforces security).
Dev proxy: Vite forwards `/api` and `/socket.io` to :4000.

Key decisions: public registration always creates `USER` (admin only via seed); user + car are created in one
nested write; ACTIVE-booking uniqueness is a SQLite partial unique index (Prisma can't model it); bookings use
`onDelete: Restrict` and store name snapshots to preserve history; simulation will be in-memory/separate and never
written as bookings; current daily rate comes from `DAILY_RATE_EGP` and is snapshotted per booking in Phase 2.

## Requirements → implementation checklist
| Requirement | Status |
|---|---|
| React+Vite, Express, SQLite, Prisma, JWT+bcrypt, Socket.IO, Leaflet deps | Written, unverified |
| Roles USER/ADMIN, backend enforcement (`requireAuth`/`requireRole`) | Written, unverified |
| Space status AVAILABLE/OCCUPIED/CLOSED; booking ACTIVE/COMPLETED/CANCELLED (enums) | Schema written, unverified |
| Unique email, unique Car.userId, unique (locationId, spaceCode) | Schema written, unverified |
| One ACTIVE booking per user / per space (DB level) | SQL written; must be appended to migration (step 3) |
| Booking snapshot fields (dailyRateAtBooking, duration, billableDays, finalCost) | Schema written |
| Pricing formula `ceil(seconds/86400)*rate` | `pricing.service.ts` written, no tests run |
| Car name "Mohamed's Car" | `cars.service.ts`, used at registration |
| Seed: 5 demo locations x 10 spaces, idempotent, admin from env | Written, unverified |
| Env example, scripts, README | Done |
| Booking / cancel / complete workflows, dashboards, map, simulation | **Phase 2+ (not in this phase)** |
| Booking transaction logic, 60s window (cancel <=60, complete >60) | Constants defined only; Phase 2 |

## Known limitations
- Never executed; expect possible typing/config fixes on first run.
- No migration committed (must be generated locally, see step 3).
- Email stored lowercased; no password reset, rate limiting, or refresh tokens.
- Demo coordinates/addresses are placeholders.

## Phase 2 tasks
1. Booking service: transactional create (check AVAILABLE, no ACTIVE booking, rely on partial unique indexes, snapshot rate/names).
2. Cancel (<=60s, server time) and complete (>60s) endpoints using `pricing.service`.
3. Socket.IO emits after commit; user booking screen with live timer; Leaflet map.
4. Tests for boundary cases at 60s and race conditions.

---
# Phase 2 — Backend, auth & booking engine

Endpoint reference: [`server/API.md`](server/API.md).

## Run the tests
```bash
cd server
npm install            # picks up vitest, supertest, socket.io-client
npm test               # builds a throw-away prisma/test.db (db push + partial indexes) and runs all suites
```
Tests use an injectable clock (`src/shared/clock.ts`), so the 0 s / 59 s / 60 s / 60.001 s boundaries run instantly.
Suites: `pricing`, `auth`, `bookings` (create, concurrency, cancel, complete, saved rate, reads), `admin`, `realtime`.
They never touch `dev.db`. If `db push` fails inside `globalSetup`, run its two commands by hand to see the error.

## Try it by hand
```bash
npm run dev:server
curl -s localhost:4000/api/auth/register -H 'content-type: application/json' -d '{"name":"Mohamed Ali","email":"mo@test.com","password":"password123"}'
# copy the token, then:
curl -s localhost:4000/api/locations -H "Authorization: Bearer $TOKEN"
curl -s -X POST localhost:4000/api/bookings -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"spaceId":"<a space id>"}'
curl -s -X PATCH localhost:4000/api/bookings/<id>/cancel -H "Authorization: Bearer $TOKEN"
```

## How the invariants are enforced
- **Same space, two users:** `UPDATE ... WHERE id=? AND status='AVAILABLE'` inside a transaction; only one request sees `count = 1`, the rest get 409.
- **One ACTIVE booking per user / per space:** pre-check for a clear error, plus the partial unique indexes as the hard guarantee (a violation is mapped to 409).
- **Cancel vs complete races:** both use `UPDATE ... WHERE id=? AND status='ACTIVE'`; the loser gets 409.
- **Write queue:** in-process, one write transaction at a time (SQLite is single-writer) with retry on lock errors; this is stability, not correctness (see `db/transaction.ts`).
- **Events:** published after commit via `modules/realtime/events.ts`; failures to publish never fail the request.
- **Money:** integer EGP, integer math. SQLite has no DECIMAL type; integers avoid float rounding entirely.

## Phase 2 requirements checklist (all UNVERIFIED until you run `npm test`)
| Requirement | Where |
|---|---|
| Register/login/me/logout, bcrypt, JWT, roles | `modules/auth`, `middleware/auth.ts` |
| Profile update (name only), own-car only, no ADMIN self-assignment | `modules/users`, `modules/cars` |
| Locations/map/spaces APIs | `modules/locations`, `modules/spaces` |
| Admin close/reopen with transition rules | `spaces/space-admin.service.ts` |
| Transactional booking creation + race protection | `bookings/bookings.service.ts` |
| Cancel (<=60s) / Complete (>60s), server time | same |
| Pricing from saved rate | `pricing/pricing.service.ts` |
| Admin monitoring APIs + transaction history | `modules/admin` |
| Activity logs (register, booking x3, close, reopen) | `activity-logs`, written inside the same transaction |
| Authenticated sockets, rooms, post-commit events | `modules/realtime` |
| Simulation boundary (stub only) | `modules/simulation` |
| Tests | `server/tests/*` |

## Known limitations / decisions to review
- No migration changes were needed for Phase 2, only a schema comment (cancelled bookings keep `finalCost = null`).
- Non-owner access to a booking returns **404**, not 403 (hides existence).
- Eligibility uses exact milliseconds; `durationSeconds` rounds **up**. At e.g. 60.5 s cancel is rejected and complete is allowed.
- JWT logout does not revoke the token. No refresh tokens, rate limiting, or password reset.
- `setCurrentDailyRate` exists but there is no admin endpoint to change the rate yet (not in the Phase 2 list).
- The write queue is per-process; run a single backend process with SQLite.
- A few lines in `tsc` output were checked only against missing-package noise; real typing issues may surface at first `npm run typecheck`.
