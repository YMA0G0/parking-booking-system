import { prisma } from "../../db/prisma.js";
import { notFound } from "../../shared/errors.js";

type Counts = { AVAILABLE: number; OCCUPIED: number; CLOSED: number };

async function countsByLocation(): Promise<Map<string, Counts>> {
  const grouped = await prisma.parkingSpace.groupBy({ by: ["locationId", "status"], _count: { _all: true } });
  const map = new Map<string, Counts>();
  for (const g of grouped) {
    const c = map.get(g.locationId) ?? { AVAILABLE: 0, OCCUPIED: 0, CLOSED: 0 };
    c[g.status] = g._count._all;
    map.set(g.locationId, c);
  }
  return map;
}
const withCounts = <L extends { id: string }>(l: L, m: Map<string, Counts>) => {
  const spaceCounts = m.get(l.id) ?? { AVAILABLE: 0, OCCUPIED: 0, CLOSED: 0 };
  return { ...l, spaceCounts, total: spaceCounts.AVAILABLE + spaceCounts.OCCUPIED + spaceCounts.CLOSED };
};

export async function listLocationsWithAvailability() {
  const [locations, m] = await Promise.all([prisma.parkingLocation.findMany({ orderBy: { code: "asc" } }), countsByLocation()]);
  return locations.map((l) => withCounts(l, m));
}

/** Lightweight payload for the map view. */
export async function listMapLocations() {
  const all = await listLocationsWithAvailability();
  return all.map((l) => ({ id: l.id, code: l.code, name: l.name, latitude: l.latitude, longitude: l.longitude, isDemo: l.isDemo, available: l.spaceCounts.AVAILABLE, total: l.total }));
}

export async function getLocation(id: string) {
  const l = await prisma.parkingLocation.findUnique({ where: { id } });
  if (!l) throw notFound("Location not found");
  return withCounts(l, await countsByLocation());
}
