// Checks Phase 1 DB acceptance criteria. Run: npm run verify:db
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
let failed = 0;
const check = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? " - " + detail : ""}`);
  if (!ok) failed++;
};

async function main() {
  const locations = await prisma.parkingLocation.count();
  const spaces = await prisma.parkingSpace.count();
  check("5 locations", locations === 5, `found ${locations}`);
  check("50 spaces", spaces === 50, `found ${spaces}`);
  const perLoc = await prisma.parkingSpace.groupBy({ by: ["locationId"], _count: { _all: true } });
  check("10 spaces per location", perLoc.length === 5 && perLoc.every((g) => g._count._all === 10));
  const admins = await prisma.user.count({ where: { role: "ADMIN" } });
  check("at least 1 admin", admins >= 1, `found ${admins}`);
  const idx = await prisma.$queryRawUnsafe<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type='index' AND name IN ('Booking_one_active_per_user','Booking_one_active_per_space')"
  );
  check("partial unique indexes for ACTIVE bookings exist", idx.length === 2, `found ${idx.length}/2`);
  const fk = await prisma.$queryRawUnsafe<unknown[]>("PRAGMA foreign_key_check");
  check("no foreign key violations", fk.length === 0);
}
main()
  .catch((e) => { console.error(e); failed++; })
  .finally(async () => { await prisma.$disconnect(); process.exit(failed ? 1 : 0); });
