import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { validateBody } from "../../middleware/validate.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { cancelBooking, completeBooking, createBooking, getMyBooking, listMyBookings } from "./bookings.service.js";

const createSchema = z.object({ spaceId: z.string().min(1).max(64) }).strict();

export const bookingsRouter = Router();
// Booking is a USER capability; admins monitor via /api/admin/*.
bookingsRouter.use(requireAuth, requireRole("USER"));
bookingsRouter.post("/", validateBody(createSchema), asyncHandler(async (req, res) => res.status(201).json({ booking: await createBooking(req.auth!.id, req.body.spaceId) })));
bookingsRouter.get("/", asyncHandler(async (req, res) => res.json({ bookings: await listMyBookings(req.auth!.id, typeof req.query.status === "string" ? req.query.status : undefined) })));
bookingsRouter.get("/:id", asyncHandler(async (req, res) => res.json({ booking: await getMyBooking(req.auth!.id, String(req.params.id)) })));
bookingsRouter.patch("/:id/cancel", asyncHandler(async (req, res) => res.json({ booking: await cancelBooking(req.auth!.id, String(req.params.id)) })));
bookingsRouter.patch("/:id/complete", asyncHandler(async (req, res) => res.json({ booking: await completeBooking(req.auth!.id, String(req.params.id)) })));
