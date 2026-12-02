# Phase 3 — Markdown inventory

Every markdown file found in the repository (there is no `docs/` folder before this phase, no
`CLAUDE.md`/`AGENTS.md`, no Phase 1/2 handoff file, and no .MD/.markdown variants). Each entry lists
what it claims and what Phase 3 must verify in code.

| # | File | Summary | Claims to verify |
|---|------|---------|------------------|
| 1 | `README.md` | Phase 1 + Phase 2 status. Setup steps, verify commands, architecture, requirement checklists, known limitations. Explicitly says Phase 1/2 were never executed in the authoring sandbox. | · Root scripts `install:all`, `db:init`, `dev:server`, `dev:client`, `dev`, `verify:db` exist. <br>· Seed = 5 locations × 10 spaces + admin from env. <br>· Public registration always creates `USER`; user + car in one nested write. <br>· Partial unique indexes for ACTIVE bookings are committed in the initial migration (README step 3 says append manually — verified already appended). <br>· Pricing `ceil(seconds/86400)*rate` with snapshot rate. <br>· Claims "unverified" — Phase 3 baseline proves the real state. |
| 2 | `server/API.md` | Complete Phase 2 API reference: auth, users, cars, locations, spaces, bookings, admin, socket events, error envelope, time/eligibility rules. | · Error envelope `{error:{code,message}}` on every failure. <br>· `POST /auth/register` → 201 `{token,user}`, role always USER, car auto-created. <br>· `GET /auth/me` returns car. <br>· Booking DTO fields incl. `canCancel`, `canComplete`, `secondsUntilCancelExpires`, `estimatedCost`, `serverTime`. <br>· Cancel iff elapsed ≤ 60 s; complete iff > 60 s (no gap). <br>· Six socket events and their room/payload shapes. <br>· Sockets are notifications only; clients must refetch on reconnect. |
| 3 | `PHASE3_MASTER_PROMPT.md` (repository parent directory, not tracked) | The Phase 3 orchestration spec: scope, waves, ownership, acceptance checklist. | · Used as the single source of truth for this phase. Not part of the app. |

## Facts established by reading the code (not just the docs)

- Client: React 18 + Vite 5 + TypeScript (strict), `react-router-dom` 6, plain CSS, **no data-fetching
  library, no test runner, no linter** before Phase 3.
- Server: Express 4 + Prisma 6 (SQLite), JWT in `Authorization: Bearer`, bcrypt, Socket.IO 4.
- Existing user client is a Phase 1 proof-of-concept (`UserHome` list + stub booking page); Admin pages are
  stubs and stay untouched (Admin Dashboard is Phase 4).
- `client/src/shared/api.ts` already attaches the bearer token from `localStorage` and maps the backend
  error envelope — Phase 3 builds on that, it does not replace the auth strategy.
- Migration `20261202224905_init` already contains `Booking_one_active_per_user` and
  `Booking_one_active_per_space` partial unique indexes (README asked to append them manually; they are
  in the committed migration).

## Discrepancies found vs. the docs

| Doc claim | Reality | Action |
|---|---|---|
| README: "No migration committed (must be generated locally)" | Migration **is** committed and applies cleanly with `prisma migrate deploy` | Documented in BASELINE.md |
| README: Phase 2 "never executed" | Server suite passes 55/55 once run (BASELINE.md) | Updated in Phase 3 docs |
| `server/API.md`: typecheck implied clean | `npm run typecheck` failed with one real TS error in `bookings.service.ts` (`status: string` vs `BookingStatus`) | Fixed in Wave 0 (typed `Prisma.BookingWhereInput`) |
| README setup: `npm install` runs dependency install scripts | npm 12 blocks dependency install scripts by default; bcrypt/prisma/esbuild binaries were missing | `allowScripts` recorded in both `package.json` files (BASELINE.md) |
