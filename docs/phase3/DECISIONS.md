# Phase 3 — Decisions log

Ambiguous points resolved during the phase, with the safest reasonable interpretation.

| # | Question | Decision | Why |
|---|---|---|---|
| 1 | Token storage: httpOnly cookie vs localStorage | Keep `localStorage` (`parking_token`) | It is the implemented backend/frontend contract. Changing it would require backend cookie support, which the spec does not allow faking. Documented as a limitation. |
| 2 | Data fetching layer | Add TanStack Query | Phase 3 needs cache invalidation/refetch semantics for socket events, reconnect, and mutation updates. Ad-hoc effects would duplicate and drift. |
| 3 | Frontend had no test runner/linter | Add vitest + jsdom + Testing Library + ESLint 9 | The spec requires every agent to run real tests/lint; without infrastructure the requirement is unmeetable. |
| 4 | UI phase boundary | Derive from the server `startedAt` + `serverTime` skew offset, ticking locally; eligibility buttons use the server flags (`canCancel`/`canComplete`) as truth | Spec: server is authoritative; the client timer must never override a server decision. |
| 5 | Cancel at exactly 60.000 s | Allowed (inclusive), per `elapsedMs <= 60000` in `bookings.service.ts` | Matches backend and the spec's "60th second is included". |
| 6 | History filtering | Use the backend `?status=` filter and tabs All/ACTIVE/COMPLETED/CANCELLED | Backend already supports it; no client-side business logic duplicated. |
| 7 | Profile editing | Name (PATCH /users/me) and car name (PATCH /cars/me) only | Those are the only fields the backend supports; email/password/role are read-only in this phase. |
| 8 | Admin Dashboard / Simulation | Not touched; existing stub pages and routes remain | Explicitly out of scope (Phase 4). |
| 9 | Map library | Leaflet + OpenStreetMap tiles directly (no react-leaflet), marker icons fixed for Vite via `shared/leaflet.ts` | No extra abstraction; satisfies "Leaflet + OSM, no API key". |
| 10 | 401 on login/register | Does not trigger the global "session expired" handler | There is no session yet; the form shows "Invalid email or password". |
| 11 | npm 12 install-script blocking | `allowScripts` recorded in `client/package.json` and `server/package.json` | Otherwise bcrypt/prisma/esbuild binaries are missing on a fresh `npm ci`; the field is ignored by older npm. |
| 12 | Server baseline type error | Fixed with `Prisma.BookingWhereInput` (no behaviour change) | `npm run typecheck` must be green for Wave 1 agents; suites still 55/55. |
