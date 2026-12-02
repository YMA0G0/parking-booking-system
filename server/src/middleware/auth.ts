import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { forbidden, unauthorized } from "../shared/errors.js";
import type { RoleName } from "../shared/constants.js";

export interface AuthUser { id: string; role: RoleName }
declare module "express-serve-static-core" {
  interface Request { auth?: AuthUser }
}

export function verifyToken(token: string): AuthUser {
  const p = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
  return { id: String(p.sub), role: p.role as RoleName };
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return next(unauthorized());
  try {
    req.auth = verifyToken(h.slice(7));
    next();
  } catch {
    next(unauthorized("Invalid or expired token"));
  }
};

export const requireRole = (...roles: RoleName[]): RequestHandler => (req, _res, next) => {
  if (!req.auth) return next(unauthorized());
  if (!roles.includes(req.auth.role)) return next(forbidden());
  next();
};
