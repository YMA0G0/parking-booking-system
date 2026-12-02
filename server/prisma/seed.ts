import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { DEMO_LOCATIONS, SPACES_PER_LOCATION } from "./seed-data.js";

const prisma = new PrismaClient();

async function main() {
  // Locations + spaces (idempotent: upsert on unique keys)
  for (const loc of DEMO_LOCATIONS) {
    const location = await prisma.parkingLocation.upsert({
      where: { code: loc.code },
      update: { name: loc.name, address: loc.address, latitude: loc.latitude, longitude: loc.longitude },
      create: { ...loc, isDemo: true },
    });
    for (let i = 1; i <= SPACES_PER_LOCATION; i++) {
      const spaceCode = `S${String(i).padStart(2, "0")}`;
      await prisma.parkingSpace.upsert({
        where: { locationId_spaceCode: { locationId: location.id, spaceCode } },
        update: {}, // never reset live status on re-seed
        create: { locationId: location.id, spaceCode },
      });
    }
  }

  // Admin from env vars (never hardcoded in the frontend)
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME ?? "Admin";
  if (!email || !password) {
    throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in server/.env before seeding.");
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.user.create({
      data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: "ADMIN" },
    });
    console.log(`Created admin ${email}`);
  } else {
    console.log(`Admin ${email} already exists - left unchanged`);
  }

  const [locations, spaces] = await Promise.all([prisma.parkingLocation.count(), prisma.parkingSpace.count()]);
  console.log(`Seed done: ${locations} locations, ${spaces} spaces`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
