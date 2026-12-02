import { prisma } from "../../db/prisma.js";
import { notFound } from "../../shared/errors.js";

/** Car name derived from owner's name: "Mohamed Ali" -> "Mohamed's Car". */
export function carNameFromOwner(ownerName: string): string {
  const first = ownerName.trim().split(/\s+/)[0] || "User";
  return `${first}'s Car`;
}

// Cars are only addressable as "my car": there is no car id in any user route, so another user's car can't be touched.
export async function getMyCar(userId: string) {
  const car = await prisma.car.findUnique({ where: { userId }, select: { id: true, name: true } });
  if (!car) throw notFound("Car not found");
  return car;
}

export async function renameMyCar(userId: string, name: string) {
  const res = await prisma.car.updateMany({ where: { userId }, data: { name } });
  if (res.count === 0) throw notFound("Car not found");
  return getMyCar(userId);
}
