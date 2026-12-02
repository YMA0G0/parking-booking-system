import { Router } from "express";

/**
 * Phase 2 boundary only. Simulation (Phase 4) must stay completely separate from operational data:
 * it must NEVER import bookings/spaces services, write to Booking/ParkingSpace/ActivityLog, or publish
 * real operational events. It will keep its own in-memory state and use its own `simulation:*` events.
 */
export const simulationRouter = Router();
simulationRouter.get("/status", (_req, res) => res.json({ implemented: false, phase: 4, touchesOperationalData: false }));
