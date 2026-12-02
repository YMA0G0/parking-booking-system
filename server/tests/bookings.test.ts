import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, bearer, book, cancel, clock, complete, DAY, makeAdmin, register, resetDb, restoreClock, SEC, spaceId, spaceStatus, T0 } from "./helpers.js";
import { prisma } from "../src/db/prisma.js";
import { setCurrentDailyRate } from "../src/modules/pricing/pricing.service.js";

beforeEach(resetDb);
afterAll(restoreClock);

async function bookedBy(email: string, code = "S01") {
  const u = await register(email.split("@")[0], email);
  const sid = await spaceId("T1", code);
  const res = await book(u.token, sid);
  expect(res.status).toBe(201);
  return { ...u, sid, bookingId: res.body.booking.id as string };
}

describe("create booking", () => {
  it("creates an ACTIVE booking, occupies the space, saves rate + server start time, logs activity", async () => {
    const u = await register("Mohamed", "m@test.com");
    const sid = await spaceId();
    clock.at(T0 + 5 * SEC);
    const res = await book(u.token, sid);
    expect(res.status).toBe(201);
    const b = res.body.booking;
    expect(b.status).toBe("ACTIVE");
    expect(b.startedAt).toBe(new Date(T0 + 5 * SEC).toISOString());
    expect(b.dailyRateAtBooking).toBe(10);
    expect(b.car.name).toBe("Mohamed's Car");
    expect(b.canCancel).toBe(true);
    expect(b.canComplete).toBe(false);
    expect(await spaceStatus(sid)).toBe("OCCUPIED");
    expect(await prisma.activityLog.count({ where: { action: "BOOKING_CREATED" } })).toBe(1);
  });

  it("rejects booking an OCCUPIED space and a CLOSED space", async () => {
    const first = await bookedBy("a@test.com");
    const other = await register("B", "b@test.com");
    const r1 = await book(other.token, first.sid);
    expect(r1.status).toBe(409);
    expect(r1.body.error.code).toBe("SPACE_NOT_AVAILABLE");

    const closed = await spaceId("T1", "S02");
    await prisma.parkingSpace.update({ where: { id: closed }, data: { status: "CLOSED" } });
    expect((await book(other.token, closed)).status).toBe(409);
    expect(await prisma.booking.count({ where: { userId: other.user.id } })).toBe(0);
  });

  it("rejects a second ACTIVE booking by the same user and leaves the 2nd space untouched", async () => {
    const a = await bookedBy("a@test.com");
    const second = await spaceId("T1", "S02");
    const res = await book(a.token, second);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("USER_HAS_ACTIVE_BOOKING");
    expect(await spaceStatus(second)).toBe("AVAILABLE");
  });

  it("404 for unknown space; 401 without token; 403 for admins; 400 for bad body", async () => {
    const u = await register("A", "a@test.com");
    expect((await book(u.token, "does-not-exist")).status).toBe(404);
    expect((await request(app).post("/api/bookings").send({ spaceId: "x" })).status).toBe(401);
    const admin = await makeAdmin();
    expect((await book(admin.token, await spaceId())).status).toBe(403);
    expect((await request(app).post("/api/bookings").set(bearer(u.token)).send({})).status).toBe(400);
  });

  it("concurrent bookings of the SAME space: exactly one wins, the rest get 409", async () => {
    const users = await Promise.all([1, 2, 3, 4, 5].map((i) => register(`U${i}`, `u${i}@test.com`)));
    const sid = await spaceId();
    const results = await Promise.all(users.map((u) => book(u.token, sid)));
    const codes = results.map((r) => r.status).sort();
    expect(codes).toEqual([201, 409, 409, 409, 409]);
    expect(await prisma.booking.count({ where: { spaceId: sid, status: "ACTIVE" } })).toBe(1);
    expect(await spaceStatus(sid)).toBe("OCCUPIED");
  });

  it("concurrent bookings by the SAME user on different spaces: only one ACTIVE booking", async () => {
    const u = await register("Solo", "solo@test.com");
    const ids = await Promise.all(["S01", "S02", "S03"].map((c) => spaceId("T1", c)));
    const results = await Promise.all(ids.map((id) => book(u.token, id)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await prisma.booking.count({ where: { userId: u.user.id, status: "ACTIVE" } })).toBe(1);
    expect(await prisma.parkingSpace.count({ where: { status: "OCCUPIED" } })).toBe(1);
  });
});

describe("DB-level safety net", () => {
  it("partial unique indexes block duplicate ACTIVE rows even if the service were bypassed", async () => {
    const a = await bookedBy("a@test.com");
    const original = await prisma.booking.findUniqueOrThrow({ where: { id: a.bookingId } });
    const { id, ...dup } = original;
    await expect(prisma.booking.create({ data: dup })).rejects.toThrow();
  });
});

describe("cancel", () => {
  it.each([[0], [59 * SEC], [60 * SEC]])("allowed at %i ms elapsed (60th second included)", async (ms) => {
    const a = await bookedBy("a@test.com");
    clock.at(T0 + ms);
    const res = await cancel(a.token, a.bookingId);
    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe("CANCELLED");
    expect(res.body.booking.finalCost).toBeNull();
    expect(await spaceStatus(a.sid)).toBe("AVAILABLE");
    expect(await prisma.activityLog.count({ where: { action: "BOOKING_CANCELLED" } })).toBe(1);
  });

  it("rejected just after 60 seconds; booking and space unchanged", async () => {
    const a = await bookedBy("a@test.com");
    clock.at(T0 + 60 * SEC + 1);
    const res = await cancel(a.token, a.bookingId);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CANCEL_WINDOW_EXPIRED");
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: a.bookingId } })).status).toBe("ACTIVE");
    expect(await spaceStatus(a.sid)).toBe("OCCUPIED");
  });

  it("non-owner cannot cancel (404) and nothing changes", async () => {
    const a = await bookedBy("a@test.com");
    const intruder = await register("Eve", "eve@test.com");
    expect((await cancel(intruder.token, a.bookingId)).status).toBe(404);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: a.bookingId } })).status).toBe("ACTIVE");
  });

  it("non-ACTIVE booking cannot be cancelled again", async () => {
    const a = await bookedBy("a@test.com");
    expect((await cancel(a.token, a.bookingId)).status).toBe(200);
    const again = await cancel(a.token, a.bookingId);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("BOOKING_NOT_ACTIVE");
  });

  it("after cancelling, the user can book again and the space is bookable by others", async () => {
    const a = await bookedBy("a@test.com");
    await cancel(a.token, a.bookingId);
    const b = await register("B", "b@test.com");
    expect((await book(b.token, a.sid)).status).toBe(201);
  });
});

describe("complete", () => {
  it("rejected at 0s, and at EXACTLY 60 seconds", async () => {
    const a = await bookedBy("a@test.com");
    for (const ms of [0, 60 * SEC]) {
      clock.at(T0 + ms);
      const res = await complete(a.token, a.bookingId);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("COMPLETE_TOO_EARLY");
    }
    expect(await spaceStatus(a.sid)).toBe("OCCUPIED");
  });

  it("succeeds just after 60s: records end, duration, days, cost; frees the space", async () => {
    const a = await bookedBy("a@test.com");
    clock.at(T0 + 60 * SEC + 1);
    const res = await complete(a.token, a.bookingId);
    expect(res.status).toBe(200);
    const b = res.body.booking;
    expect(b.status).toBe("COMPLETED");
    expect(b.endedAt).toBe(new Date(T0 + 60 * SEC + 1).toISOString());
    expect(b.durationSeconds).toBe(61); // started seconds count
    expect(b.billableDays).toBe(1);
    expect(b.finalCost).toBe(10);
    expect(await spaceStatus(a.sid)).toBe("AVAILABLE");
    expect(await prisma.activityLog.count({ where: { action: "BOOKING_COMPLETED" } })).toBe(1);
  });

  it.each([
    [61 * SEC, 1, 10],
    [DAY, 1, 10], // exactly 24h = 1 day
    [DAY + SEC, 2, 20], // one second into day 2
    [2 * DAY, 2, 20],
    [2 * DAY + SEC, 3, 30],
  ])("elapsed %i ms -> %i day(s), %i EGP", async (ms, days, cost) => {
    const a = await bookedBy("a@test.com");
    clock.at(T0 + ms);
    const res = await complete(a.token, a.bookingId);
    expect(res.status).toBe(200);
    expect(res.body.booking.billableDays).toBe(days);
    expect(res.body.booking.finalCost).toBe(cost);
  });

  it("old booking keeps its SAVED rate when the current rate changes", async () => {
    const a = await bookedBy("a@test.com"); // saved at 10
    setCurrentDailyRate(25);
    clock.at(T0 + DAY + SEC);
    const res = await complete(a.token, a.bookingId);
    expect(res.body.booking.dailyRateAtBooking).toBe(10);
    expect(res.body.booking.finalCost).toBe(20); // 2 days * 10, not 2 * 25

    const b = await register("B", "b@test.com");
    const nb = await book(b.token, await spaceId("T1", "S02"));
    expect(nb.body.booking.dailyRateAtBooking).toBe(25); // new bookings use the new rate
  });

  it("non-owner cannot complete; completed booking cannot be completed or cancelled again", async () => {
    const a = await bookedBy("a@test.com");
    const eve = await register("Eve", "eve@test.com");
    clock.at(T0 + 120 * SEC);
    expect((await complete(eve.token, a.bookingId)).status).toBe(404);
    expect((await complete(a.token, a.bookingId)).status).toBe(200);
    expect((await complete(a.token, a.bookingId)).status).toBe(409);
    expect((await cancel(a.token, a.bookingId)).status).toBe(409);
  });

  it("racing cancel vs complete at the same instant is impossible; a request pair never both succeed", async () => {
    const a = await bookedBy("a@test.com");
    clock.at(T0 + 60 * SEC); // only cancel is eligible here
    const [c1, c2] = await Promise.all([cancel(a.token, a.bookingId), complete(a.token, a.bookingId)]);
    expect([c1.status, c2.status].sort()).toEqual([200, 409]);
  });
});

describe("reading bookings", () => {
  it("lists only my bookings; another user's booking is 404", async () => {
    const a = await bookedBy("a@test.com");
    const eve = await register("Eve", "eve@test.com");
    expect((await request(app).get(`/api/bookings/${a.bookingId}`).set(bearer(eve.token))).status).toBe(404);
    expect((await request(app).get("/api/bookings").set(bearer(eve.token))).body.bookings).toHaveLength(0);
    const mine = await request(app).get("/api/bookings").set(bearer(a.token));
    expect(mine.body.bookings).toHaveLength(1);
    expect(mine.body.bookings[0].estimatedCost).toBe(10);
    expect((await request(app).get(`/api/bookings/${a.bookingId}`)).status).toBe(401);
  });

  it("exposes elapsed time and eligibility flags", async () => {
    const a = await bookedBy("a@test.com");
    clock.at(T0 + 30 * SEC);
    let b = (await request(app).get(`/api/bookings/${a.bookingId}`).set(bearer(a.token))).body.booking;
    expect(b.elapsedSeconds).toBe(30);
    expect(b.canCancel).toBe(true);
    expect(b.secondsUntilCancelExpires).toBe(30);
    clock.at(T0 + 90 * SEC);
    b = (await request(app).get(`/api/bookings/${a.bookingId}`).set(bearer(a.token))).body.booking;
    expect(b.canCancel).toBe(false);
    expect(b.canComplete).toBe(true);
  });
});
