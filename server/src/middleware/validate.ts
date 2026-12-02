import type { RequestHandler } from "express";
import type { ZodSchema } from "zod";
import { badRequest } from "../shared/errors.js";

export const validateBody = (schema: ZodSchema): RequestHandler => (req, _res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success) return next(badRequest(r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), "VALIDATION_ERROR"));
  req.body = r.data;
  next();
};
