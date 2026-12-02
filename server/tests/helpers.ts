import request from "supertest";
import bcrypt from "bcrypt";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { resetClock, setClock } from "../src/shared/clock.js";
import { resetPublisher } from "../src/modules/realtime/events.js";
import { setCurrentDailyRate } from "../src/modules/pricing/pricing.service.js";

export const app = createApp();
export const T0 = new Date("2030-01-01T00:00:00.000Z").getTime();
export const SEC = 1000;
export const DAY = 86_400 * SEC;

/** Controlled clock: no sleeping in tests. */
export const clock = { now: T0, at(ms: number) { this.now = ms; }, advance(ms: number) { this.now += ms; } };

export async function resetDb() {
  clock.at(T0);
  setClock(() => new Date(clock.now));
  resetPublisher();
  setCurrentDailyRate(null);
  await prisma.activityLog.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.car.deleteMany();
  await prisma.user.deleteMany();
  await prisma.parkingSpace.deleteMany();
  await prisma.parkingLocation.deleteMany();
  for (const code of ["T1", "T2"]) {
    const l = await prisma.parkingLocation.create({ data: { code, name: `Test Location ${code}`, address: "demo", latitude: 30, longitude: 31 } });
    for (const s of ["S01", "S02", "S03"]) await prisma.parkingSpace.create({ data: { locationId: l.id, spaceCode: s } });
  }
}
export const restoreClock = () => resetClock();

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

export async function register(name: string, email: string, password = "password123") {
  const res = await request(app).post("/api/auth/register").send({ name, email, password });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token as string, user: res.body.user as { id: string; name: string; email: string; role: string } };
}

export async function makeAdmin(email = "admin@test.local", password = "adminpass123") {
  const u = await prisma.user.create({ data: { name: "Admin", email, passwordHash: await bcrypt.hash(password, 4), role: "ADMIN" } });
  const res = await request(app).post("/api/auth/login").send({ email, password });
  return { token: res.body.token as string, id: u.id };
}

export async function spaceId(location = "T1", code = "S01") {
  const s = await prisma.parkingSpace.findFirstOrThrow({ where: { spaceCode: code, location: { code: location } } });
  return s.id;
}

export const book = (token: string, sid: string) => request(app).post("/api/bookings").set(bearer(token)).send({ spaceId: sid });
export const cancel = (token: string, id: string) => request(app).patch(`/api/bookings/${id}/cancel`).set(bearer(token));
export const complete = (token: string, id: string) => request(app).patch(`/api/bookings/${id}/complete`).set(bearer(token));
export const spaceStatus = async (id: string) => (await prisma.parkingSpace.findUniqueOrThrow({ where: { id } })).status;
