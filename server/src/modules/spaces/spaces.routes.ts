import { Router } from "express";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { getSpace } from "./spaces.service.js";

export const spacesRouter = Router();
spacesRouter.use(requireAuth);
spacesRouter.get("/:id", asyncHandler(async (req, res) => res.json({ space: await getSpace(String(req.params.id)) })));
