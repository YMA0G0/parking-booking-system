import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { validateBody } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/auth.js";
import { getMyCar, renameMyCar } from "./cars.service.js";

const schema = z.object({ name: z.string().trim().min(1).max(80) }).strict();
export const carsRouter = Router();
carsRouter.use(requireAuth);
carsRouter.get("/me", asyncHandler(async (req, res) => res.json({ car: await getMyCar(req.auth!.id) })));
carsRouter.patch("/me", validateBody(schema), asyncHandler(async (req, res) => res.json({ car: await renameMyCar(req.auth!.id, req.body.name) })));
