import { prisma } from "../../db/prisma.js";
import { notFound } from "../../shared/errors.js";

const select = { id: true, locationId: true, spaceCode: true, status: true } as const;

export async function listSpacesForLocation(locationId: string) {
  if (!(await prisma.parkingLocation.findUnique({ where: { id: locationId }, select: { id: true } }))) throw notFound("Location not found");
  return prisma.parkingSpace.findMany({ where: { locationId }, orderBy: { spaceCode: "asc" }, select });
}

/** Public space details (no booking/user info). */
export async function getSpace(id: string) {
  const s = await prisma.parkingSpace.findUnique({ where: { id }, select: { ...select, location: { select: { id: true, name: true, code: true } } } });
  if (!s) throw notFound("Space not found");
  return s;
}
