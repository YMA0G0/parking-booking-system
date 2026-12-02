import { Router } from "express";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { validateBody } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/auth.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import * as auth from "./auth.service.js";
import { getProfile } from "../users/users.service.js";

export const authRouter = Router();
authRouter.post("/register", validateBody(registerSchema), asyncHandler(async (req, res) => res.status(201).json(await auth.register(req.body))));
authRouter.post("/login", validateBody(loginSchema), asyncHandler(async (req, res) => res.json(await auth.login(req.body))));
authRouter.get("/me", requireAuth, asyncHandler(async (req, res) => res.json({ user: await getProfile(req.auth!.id) })));
// JWTs are stateless: logout = the client discards its token. The endpoint exists so clients have one place to call; it does not revoke the token (it simply expires per JWT_EXPIRES_IN).
authRouter.post("/logout", requireAuth, (_req, res) => res.status(204).end());
