import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { validateBody } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/auth.js";
import { getProfile, updateProfile } from "./users.service.js";

// .strict(): any extra field (e.g. "role") is rejected with 400 instead of silently ignored.
const updateSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();

export const usersRouter = Router();
usersRouter.use(requireAuth);
usersRouter.get("/me", asyncHandler(async (req, res) => res.json({ user: await getProfile(req.auth!.id) })));
usersRouter.patch("/me", validateBody(updateSchema), asyncHandler(async (req, res) => res.json({ user: await updateProfile(req.auth!.id, req.body) })));
