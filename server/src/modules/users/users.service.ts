import { prisma } from "../../db/prisma.js";
import { runWriteTx } from "../../db/transaction.js";
import { unauthorized } from "../../shared/errors.js";
import { carNameFromOwner } from "../cars/cars.service.js";

const select = { id: true, name: true, email: true, role: true, createdAt: true, car: { select: { id: true, name: true } } } as const;

export async function getProfile(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select });
  if (!u) throw unauthorized("User no longer exists");
  return u;
}

/** Only `name` is updatable. Role/email/password can't be changed here. If the car still has the default derived name, it follows the rename. */
export async function updateProfile(userId: string, input: { name: string }) {
  return runWriteTx(async (tx) => {
    const current = await tx.user.findUnique({ where: { id: userId }, include: { car: true } });
    if (!current) throw unauthorized("User no longer exists");
    await tx.user.update({ where: { id: userId }, data: { name: input.name } });
    if (current.car && current.car.name === carNameFromOwner(current.name)) {
      await tx.car.update({ where: { userId }, data: { name: carNameFromOwner(input.name) } });
    }
    return tx.user.findUniqueOrThrow({ where: { id: userId }, select });
  });
}
