import { execSync } from "node:child_process";

/** Builds a fresh, throw-away SQLite DB (prisma/test.db) from the schema + the partial unique indexes. Never touches dev.db. */
export default function setup() {
  const env = { ...process.env, DATABASE_URL: "file:./test.db" };
  const run = (cmd: string) => execSync(cmd, { cwd: process.cwd(), env, stdio: "pipe" });
  run("npx prisma db push --force-reset --skip-generate --accept-data-loss");
  run("npx prisma db execute --schema prisma/schema.prisma --file prisma/sql/active_booking_constraints.sql");
}
