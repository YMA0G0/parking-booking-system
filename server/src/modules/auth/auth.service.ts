import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma.js";
import { runWriteTx } from "../../db/transaction.js";
import { env } from "../../config/env.js";
import { conflict, unauthorized } from "../../shared/errors.js";
import { Actions } from "../../shared/constants.js";
import { carNameFromOwner } from "../cars/cars.service.js";
import { logActivity } from "../activity-logs/activity-logs.service.js";

type PublicUser = { id: string; name: string; email: string; role: string };
const toPublic = (u: PublicUser): PublicUser => ({ id: u.id, name: u.name, email: u.email, role: u.role }); // never includes passwordHash

const sign = (u: { id: string; role: string }) =>
  jwt.sign({ role: u.role }, env.JWT_SECRET, { subject: u.id, expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] });

export async function register(input: { name: string; email: string; password: string }) {
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw conflict("Email already registered", "EMAIL_TAKEN");
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await runWriteTx(async (tx) => {
      // Role is hard-coded to USER: public registration can never create an ADMIN, whatever the body says.
      const u = await tx.user.create({
        data: { name: input.name, email: input.email, passwordHash, role: "USER", car: { create: { name: carNameFromOwner(input.name) } } },
      });
      await logActivity(tx, { actorId: u.id, action: Actions.USER_REGISTERED, entityType: "User", entityId: u.id });
      return u;
    });
    return { token: sign(user), user: toPublic(user) };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("Email already registered", "EMAIL_TAKEN");
    throw e;
  }
}

export async function login(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) throw unauthorized("Invalid email or password");
  return { token: sign(user), user: toPublic(user) };
}
