import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env")) process.loadEnvFile(".env");

const loopback = new Set(["127.0.0.1", "localhost", "[::1]"]);
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error("Set TEST_DATABASE_URL to a disposable local PostgreSQL database.");
const testDatabase = new URL(testUrl);
if (
  !["postgres:", "postgresql:"].includes(testDatabase.protocol) ||
  !loopback.has(testDatabase.hostname) ||
  testDatabase.searchParams.has("host") ||
  testDatabase.pathname.length <= 1
) {
  throw new Error("TEST_DATABASE_URL must point to a named loopback PostgreSQL database.");
}
const appDatabase = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : undefined;
if (
  appDatabase && loopback.has(appDatabase.hostname) &&
  (appDatabase.port || "5432") === (testDatabase.port || "5432") &&
  decodeURIComponent(appDatabase.pathname) === decodeURIComponent(testDatabase.pathname)
) {
  throw new Error("Use a different database for TEST_DATABASE_URL than for DATABASE_URL.");
}

const baseURL = process.env.E2E_BASE_URL || "http://localhost:3100";
if (!loopback.has(new URL(baseURL).hostname)) {
  throw new Error("E2E_BASE_URL must point to a local test server.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run dev -- --port 3100",
        url: baseURL,
        env: {
          DATABASE_URL: testUrl,
          APP_URL: baseURL,
          COOKIE_SECURE: "false",
          EMAIL_DRIVER: "console",
          REQUIRE_EMAIL_VERIFICATION: "false",
          ALLOWED_EMAIL_DOMAINS: "",
        },
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
