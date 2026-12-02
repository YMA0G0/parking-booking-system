import { Router } from "express";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { getLocation, listLocationsWithAvailability, listMapLocations } from "./locations.service.js";
import { listSpacesForLocation } from "../spaces/spaces.service.js";

export const locationsRouter = Router();
locationsRouter.use(requireAuth);
locationsRouter.get("/", asyncHandler(async (_req, res) => res.json({ locations: await listLocationsWithAvailability() })));
locationsRouter.get("/map", asyncHandler(async (_req, res) => res.json({ locations: await listMapLocations() })));
locationsRouter.get("/:id", asyncHandler(async (req, res) => res.json({ location: await getLocation(String(req.params.id)) })));
locationsRouter.get("/:id/spaces", asyncHandler(async (req, res) => res.json({ spaces: await listSpacesForLocation(String(req.params.id)) })));
