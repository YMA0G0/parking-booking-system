import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["tests/globalSetup.ts"],
    env: {
      // Relative file: URLs resolve against the prisma/ folder, for both the CLI and the client.
      DATABASE_URL: "file:./test.db",
      JWT_SECRET: "test-secret-test-secret-test-secret",
      JWT_EXPIRES_IN: "1h",
      DAILY_RATE_EGP: "10",
      CLIENT_ORIGIN: "http://localhost:5173",
    },
    fileParallelism: false, // all files share one SQLite test DB
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
