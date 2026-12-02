import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, bearer, makeAdmin, register, resetDb, restoreClock } from "./helpers.js";
import { prisma } from "../src/db/prisma.js";

beforeEach(resetDb);
afterAll(restoreClock);

describe("auth", () => {
  it("registers a user, creates exactly one derived car, never returns the hash", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Mohamed Ali", email: "Mo@Test.com", password: "password123" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("USER");
    expect(res.body.user.email).toBe("mo@test.com");
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
    const me = await request(app).get("/api/auth/me").set(bearer(res.body.token));
    expect(me.body.user.car.name).toBe("Mohamed's Car");
    expect(await prisma.car.count()).toBe(1);
  });

  it("hashes the password with bcrypt", async () => {
    await register("Sara", "sara@test.com", "password123");
    const u = await prisma.user.findUniqueOrThrow({ where: { email: "sara@test.com" } });
    expect(u.passwordHash).not.toBe("password123");
    expect(u.passwordHash.startsWith("$2")).toBe(true);
  });

  it("rejects duplicate email and invalid input", async () => {
    await register("A", "a@test.com");
    expect((await request(app).post("/api/auth/register").send({ name: "B", email: "a@test.com", password: "password123" })).status).toBe(409);
    expect((await request(app).post("/api/auth/register").send({ name: "B", email: "bad", password: "short" })).status).toBe(400);
  });

  it("logs in with correct credentials and rejects wrong ones", async () => {
    await register("A", "a@test.com", "password123");
    expect((await request(app).post("/api/auth/login").send({ email: "a@test.com", password: "password123" })).status).toBe(200);
    expect((await request(app).post("/api/auth/login").send({ email: "a@test.com", password: "wrong-password" })).status).toBe(401);
    expect((await request(app).post("/api/auth/login").send({ email: "nobody@test.com", password: "password123" })).status).toBe(401);
  });

  it("protects routes: no/invalid token -> 401", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set(bearer("garbage"))).status).toBe(401);
  });

  it("logout returns 204 for an authenticated user", async () => {
    const { token } = await register("A", "a@test.com");
    expect((await request(app).post("/api/auth/logout").set(bearer(token))).status).toBe(204);
  });

  it("USER cannot become ADMIN via registration", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "Evil", email: "evil@test.com", password: "password123", role: "ADMIN" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("USER");
    expect((await prisma.user.findUniqueOrThrow({ where: { email: "evil@test.com" } })).role).toBe("USER");
  });

  it("USER cannot become ADMIN via profile update; name update works and renames default car", async () => {
    const { token, user } = await register("Mohamed", "m@test.com");
    expect((await request(app).patch("/api/users/me").set(bearer(token)).send({ role: "ADMIN" })).status).toBe(400);
    expect((await request(app).patch("/api/users/me").set(bearer(token)).send({ name: "Omar", role: "ADMIN" })).status).toBe(400);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe("USER");
    const ok = await request(app).patch("/api/users/me").set(bearer(token)).send({ name: "Omar" });
    expect(ok.status).toBe(200);
    expect(ok.body.user.car.name).toBe("Omar's Car");
  });

  it("users only reach their own car; role gating on admin routes", async () => {
    const a = await register("Alice", "alice@test.com");
    const b = await register("Bob", "bob@test.com");
    const carA = await request(app).get("/api/cars/me").set(bearer(a.token));
    const carB = await request(app).get("/api/cars/me").set(bearer(b.token));
    expect(carA.body.car.id).not.toBe(carB.body.car.id);
    await request(app).patch("/api/cars/me").set(bearer(a.token)).send({ name: "Zippy" });
    expect((await request(app).get("/api/cars/me").set(bearer(b.token))).body.car.name).toBe("Bob's Car");

    const admin = await makeAdmin();
    expect((await request(app).get("/api/admin/ping").set(bearer(a.token))).status).toBe(403);
    expect((await request(app).get("/api/admin/ping")).status).toBe(401);
    expect((await request(app).get("/api/admin/ping").set(bearer(admin.token))).status).toBe(200);
  });
});
