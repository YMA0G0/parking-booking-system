import { Router } from "express";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import * as admin from "./admin.service.js";
import { closeSpace, reopenSpace } from "../spaces/space-admin.service.js";
import { listActivity } from "../activity-logs/activity-logs.service.js";
import { simulationRouter } from "../simulation/simulation.routes.js";

export const adminRouter = Router();
// Every /api/admin route: valid JWT AND role ADMIN, checked server-side.
adminRouter.use(requireAuth, requireRole("ADMIN"));

const q = (req: { query: unknown }) => req.query as Record<string, unknown>;

adminRouter.get("/ping", (_req, res) => res.json({ ok: true }));
adminRouter.get("/dashboard", asyncHandler(async (_req, res) => res.json({ stats: await admin.dashboard() })));

adminRouter.get("/locations", asyncHandler(async (_req, res) => res.json({ locations: await admin.adminListLocations() })));
adminRouter.get("/locations/:id", asyncHandler(async (req, res) => res.json(await admin.adminLocationDetails(String(req.params.id)))));

adminRouter.get("/bookings", asyncHandler(async (req, res) => res.json(await admin.adminListBookings(q(req)))));
adminRouter.get("/bookings/active", asyncHandler(async (req, res) => res.json(await admin.adminListBookings(q(req), "ACTIVE"))));
adminRouter.get("/bookings/completed", asyncHandler(async (req, res) => res.json(await admin.adminListBookings(q(req), "COMPLETED"))));
adminRouter.get("/bookings/cancelled", asyncHandler(async (req, res) => res.json(await admin.adminListBookings(q(req), "CANCELLED"))));
adminRouter.get("/bookings/:id", asyncHandler(async (req, res) => res.json({ booking: await admin.adminGetBooking(String(req.params.id)) })));

adminRouter.get("/parking-activity", asyncHandler(async (_req, res) => res.json({ activity: await admin.currentParkingActivity() })));
adminRouter.get("/transactions", asyncHandler(async (req, res) => res.json(await admin.adminTransactions(q(req)))));
adminRouter.get("/users", asyncHandler(async (req, res) => res.json(await admin.adminListUsers(q(req)))));
adminRouter.get("/cars", asyncHandler(async (req, res) => res.json(await admin.adminListCars(q(req)))));
adminRouter.get("/activity", asyncHandler(async (req, res) => res.json(await listActivity(q(req)))));

adminRouter.patch("/spaces/:id/close", asyncHandler(async (req, res) => res.json({ space: await closeSpace(req.auth!.id, String(req.params.id)) })));
adminRouter.patch("/spaces/:id/reopen", asyncHandler(async (req, res) => res.json({ space: await reopenSpace(req.auth!.id, String(req.params.id)) })));

adminRouter.use("/simulation", simulationRouter);
