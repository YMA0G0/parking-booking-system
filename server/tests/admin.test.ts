import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, bearer, book, clock, complete, makeAdmin, register, resetDb, restoreClock, SEC, spaceId, spaceStatus, T0 } from "./helpers.js";
import { prisma } from "../src/db/prisma.js";

beforeEach(resetDb);
afterAll(restoreClock);

const close = (t: string, id: string) => request(app).patch(`/api/admin/spaces/${id}/close`).set(bearer(t));
const reopen = (t: string, id: string) => request(app).patch(`/api/admin/spaces/${id}/reopen`).set(bearer(t));

describe("admin authorization", () => {
  it("USER gets 403 and anonymous gets 401 on every admin route", async () => {
    const u = await register("A", "a@test.com");
    const sid = await spaceId();
    const routes = ["/api/admin/dashboard", "/api/admin/locations", "/api/admin/bookings", "/api/admin/bookings/active", "/api/admin/users", "/api/admin/cars", "/api/admin/activity", "/api/admin/transactions", "/api/admin/parking-activity", "/api/admin/simulation/status"];
    for (const r of routes) {
      expect((await request(app).get(r).set(bearer(u.token))).status, r).toBe(403);
      expect((await request(app).get(r)).status, r).toBe(401);
    }
    expect((await close(u.token, sid)).status).toBe(403);
    expect((await reopen(u.token, sid)).status).toBe(403);
    expect(await spaceStatus(sid)).toBe("AVAILABLE");
  });
});

describe("close / reopen", () => {
  it("closes AVAILABLE, reopens CLOSED, logs activity with actor", async () => {
    const admin = await makeAdmin();
    const sid = await spaceId();
    expect((await close(admin.token, sid)).body.space.status).toBe("CLOSED");
    expect(await spaceStatus(sid)).toBe("CLOSED");
    expect((await reopen(admin.token, sid)).body.space.status).toBe("AVAILABLE");
    expect(await spaceStatus(sid)).toBe("AVAILABLE");
    const logs = await prisma.activityLog.findMany({ where: { entityId: sid }, orderBy: { createdAt: "asc" } });
    expect(logs.map((l) => l.action).sort()).toEqual(["SPACE_CLOSED", "SPACE_REOPENED"]);
    expect(logs.every((l) => l.actorId === admin.id)).toBe(true);
  });

  it("cannot close an OCCUPIED space", async () => {
    const admin = await makeAdmin();
    const u = await register("A", "a@test.com");
    const sid = await spaceId();
    await book(u.token, sid);
    const res = await close(admin.token, sid);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SPACE_OCCUPIED");
    expect(await spaceStatus(sid)).toBe("OCCUPIED");
  });

  it("rejects invalid transitions: close CLOSED, reopen AVAILABLE, reopen OCCUPIED; 404 unknown", async () => {
    const admin = await makeAdmin();
    const u = await register("A", "a@test.com");
    const s1 = await spaceId("T1", "S01");
    const s2 = await spaceId("T1", "S02");
    await close(admin.token, s1);
    expect((await close(admin.token, s1)).status).toBe(409);
    expect((await reopen(admin.token, s2)).status).toBe(409);
    await book(u.token, s2);
    expect((await reopen(admin.token, s2)).status).toBe(409);
    expect((await close(admin.token, "nope")).status).toBe(404);
  });

  it("a closed space cannot be booked; once reopened it can", async () => {
    const admin = await makeAdmin();
    const u = await register("A", "a@test.com");
    const sid = await spaceId();
    await close(admin.token, sid);
    expect((await book(u.token, sid)).status).toBe(409);
    await reopen(admin.token, sid);
    expect((await book(u.token, sid)).status).toBe(201);
  });
});

describe("admin monitoring", () => {
  it("dashboard, bookings lists, transactions, users (no password hash), cars, activity", async () => {
    const admin = await makeAdmin();
    const a = await register("Alice", "alice@test.com");
    const b = await register("Bob", "bob@test.com");
    const ra = await book(a.token, await spaceId("T1", "S01"));
    await book(b.token, await spaceId("T1", "S02"));
    clock.at(T0 + 120 * SEC);
    await complete(a.token, ra.body.booking.id);

    const dash = (await request(app).get("/api/admin/dashboard").set(bearer(admin.token))).body.stats;
    expect(dash.bookings).toEqual({ active: 1, completed: 1, cancelled: 0 });
    expect(dash.spaces.OCCUPIED).toBe(1);
    expect(dash.spaces.total).toBe(6);
    expect(dash.totalBilledEgp).toBe(10);

    const active = await request(app).get("/api/admin/bookings/active").set(bearer(admin.token));
    expect(active.body.items).toHaveLength(1);
    expect(active.body.items[0].user.email).toBe("bob@test.com");
    expect((await request(app).get("/api/admin/bookings/completed").set(bearer(admin.token))).body.total).toBe(1);
    expect((await request(app).get("/api/admin/bookings/cancelled").set(bearer(admin.token))).body.total).toBe(0);
    expect((await request(app).get("/api/admin/transactions").set(bearer(admin.token))).body.items[0].finalCost).toBe(10);
    expect((await request(app).get("/api/admin/parking-activity").set(bearer(admin.token))).body.activity).toHaveLength(1);

    const users = await request(app).get("/api/admin/users").set(bearer(admin.token));
    expect(JSON.stringify(users.body)).not.toContain("passwordHash");
    expect(users.body.total).toBe(3);
    expect((await request(app).get("/api/admin/cars").set(bearer(admin.token))).body.total).toBe(2);
    expect((await request(app).get("/api/admin/activity?action=BOOKING_CREATED").set(bearer(admin.token))).body.total).toBe(2);

    const loc = await prisma.parkingLocation.findFirstOrThrow({ where: { code: "T1" } });
    const det = await request(app).get(`/api/admin/locations/${loc.id}`).set(bearer(admin.token));
    expect(det.body.spaces.find((s: { spaceCode: string }) => s.spaceCode === "S02").activeBooking.user.email).toBe("bob@test.com");
  });
});
