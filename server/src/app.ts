import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { prisma } from "./db/prisma.js";
import { getCurrentDailyRate } from "./modules/pricing/pricing.service.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { carsRouter } from "./modules/cars/cars.routes.js";
import { locationsRouter } from "./modules/locations/locations.routes.js";
import { spacesRouter } from "./modules/spaces/spaces.routes.js";
import { bookingsRouter } from "./modules/bookings/bookings.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";

export function createApp() {
  const app = express();
  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", dailyRateEgp: getCurrentDailyRate() });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/cars", carsRouter);
  app.use("/api/locations", locationsRouter);
  app.use("/api/spaces", spacesRouter);
  app.use("/api/bookings", bookingsRouter);
  app.use("/api/admin", adminRouter);

  app.use((_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } }));
  app.use(errorHandler);
  return app;
}
