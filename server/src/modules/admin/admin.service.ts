import { prisma } from "../../db/prisma.js";
import { notFound } from "../../shared/errors.js";
import { nowDate } from "../../shared/clock.js";
import { pageResult, parsePagination } from "../../shared/pagination.js";
import { toBookingDto } from "../bookings/bookings.dto.js";
import { getLocation, listLocationsWithAvailability } from "../locations/locations.service.js";

const userSel = { select: { id: true, name: true, email: true } } as const;
const statuses = ["ACTIVE", "COMPLETED", "CANCELLED"] as const;
type St = (typeof statuses)[number];

export async function dashboard() {
  const [users, spaceGroups, active, completed, cancelled, revenue, locations] = await Promise.all([
    prisma.user.count({ where: { role: "USER" } }),
    prisma.parkingSpace.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.booking.count({ where: { status: "ACTIVE" } }),
    prisma.booking.count({ where: { status: "COMPLETED" } }),
    prisma.booking.count({ where: { status: "CANCELLED" } }),
    prisma.booking.aggregate({ where: { status: "COMPLETED" }, _sum: { finalCost: true } }),
    prisma.parkingLocation.count(),
  ]);
  const spaces = { AVAILABLE: 0, OCCUPIED: 0, CLOSED: 0 };
  for (const g of spaceGroups) spaces[g.status] = g._count._all;
  const total = spaces.AVAILABLE + spaces.OCCUPIED + spaces.CLOSED;
  return {
    locations, users, spaces: { ...spaces, total },
    bookings: { active, completed, cancelled },
    // lifecycle/cost record sum (EGP) — NOT payments; there is no payment processing
    totalBilledEgp: revenue._sum.finalCost ?? 0,
    occupancyPercent: total ? Math.round((spaces.OCCUPIED * 100) / total) : 0,
  };
}

export const adminListLocations = () => listLocationsWithAvailability();

export async function adminLocationDetails(id: string) {
  const location = await getLocation(id);
  const spaces = await prisma.parkingSpace.findMany({
    where: { locationId: id }, orderBy: { spaceCode: "asc" },
    include: { bookings: { where: { status: "ACTIVE" }, take: 1, select: { id: true, startedAt: true, user: userSel } } },
  });
  return {
    location,
    spaces: spaces.map((s) => ({ id: s.id, spaceCode: s.spaceCode, status: s.status, activeBooking: s.bookings[0] ? { id: s.bookings[0].id, startedAt: s.bookings[0].startedAt.toISOString(), user: s.bookings[0].user } : null })),
  };
}

export async function adminListBookings(query: Record<string, unknown>, forced?: St | St[]) {
  const pg = parsePagination(query);
  const status = forced ?? (typeof query.status === "string" && (statuses as readonly string[]).includes(query.status) ? (query.status as St) : undefined);
  const where = {
    ...(status ? { status: Array.isArray(status) ? { in: status } : status } : {}),
    ...(typeof query.userId === "string" ? { userId: query.userId } : {}),
    ...(typeof query.locationId === "string" ? { locationId: query.locationId } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.booking.findMany({ where, orderBy: { startedAt: "desc" }, skip: pg.skip, take: pg.take, include: { user: userSel } }),
    prisma.booking.count({ where }),
  ]);
  const now = nowDate();
  return pageResult(rows.map((b) => ({ ...toBookingDto(b, now), user: b.user })), total, pg);
}

/** "Transaction history" = booking lifecycle + cost records (no payments exist). */
export async function adminTransactions(query: Record<string, unknown>) {
  const pg = parsePagination(query);
  const where = { status: { in: ["COMPLETED", "CANCELLED"] as St[] } };
  const [rows, total] = await Promise.all([
    prisma.booking.findMany({ where, orderBy: { endedAt: "desc" }, skip: pg.skip, take: pg.take, include: { user: userSel } }),
    prisma.booking.count({ where }),
  ]);
  const items = rows.map((b) => ({
    bookingId: b.id, user: b.user, status: b.status, location: b.locationNameSnapshot, spaceCode: b.spaceCodeSnapshot, car: b.carNameSnapshot,
    startedAt: b.startedAt.toISOString(), endedAt: b.endedAt?.toISOString() ?? null,
    durationSeconds: b.durationSeconds, billableDays: b.billableDays, dailyRateAtBooking: b.dailyRateAtBooking, finalCost: b.finalCost,
  }));
  return pageResult(items, total, pg);
}

/** Current parking activity: who is parked where right now. */
export async function currentParkingActivity() {
  const rows = await prisma.booking.findMany({ where: { status: "ACTIVE" }, orderBy: { startedAt: "asc" }, include: { user: userSel } });
  const now = nowDate();
  return rows.map((b) => ({ ...toBookingDto(b, now), user: b.user }));
}

export async function adminListUsers(query: Record<string, unknown>) {
  const pg = parsePagination(query);
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take,
      select: { id: true, name: true, email: true, role: true, createdAt: true, car: { select: { id: true, name: true } }, _count: { select: { bookings: true } } }, // never passwordHash
    }),
    prisma.user.count(),
  ]);
  return pageResult(rows.map(({ _count, ...u }) => ({ ...u, bookingCount: _count.bookings })), total, pg);
}

export async function adminListCars(query: Record<string, unknown>) {
  const pg = parsePagination(query);
  const [rows, total] = await Promise.all([
    prisma.car.findMany({ orderBy: { name: "asc" }, skip: pg.skip, take: pg.take, include: { user: userSel } }),
    prisma.car.count(),
  ]);
  return pageResult(rows.map((c) => ({ id: c.id, name: c.name, owner: c.user })), total, pg);
}

export async function adminGetBooking(id: string) {
  const b = await prisma.booking.findUnique({ where: { id }, include: { user: userSel } });
  if (!b) throw notFound("Booking not found");
  return { ...toBookingDto(b, nowDate()), user: b.user };
}
