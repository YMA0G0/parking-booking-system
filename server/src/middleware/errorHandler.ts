import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError } from "../shared/errors.js";

const body = (code: string, message: string) => ({ error: { code, message } });

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) return res.status(err.status).json(body(err.code, err.message));
  if (err instanceof ZodError) return res.status(400).json(body("VALIDATION_ERROR", err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
  if ((err as { type?: string })?.type === "entity.parse.failed") return res.status(400).json(body("BAD_JSON", "Malformed JSON body"));
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return res.status(409).json(body("CONFLICT", "The operation conflicts with existing data"));
    if (err.code === "P2025") return res.status(404).json(body("NOT_FOUND", "Record not found"));
  }
  console.error(err); // full detail only in server logs, never in the response
  res.status(500).json(body("INTERNAL", "Internal server error"));
};
