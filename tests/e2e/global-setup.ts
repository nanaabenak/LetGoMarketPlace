import { execSync } from "node:child_process";
import { hash } from "@node-rs/argon2";
import { createPrismaClient } from "../../src/lib/prisma-client";
import { ADMIN } from "./helpers";

/**
 * Prepares a deterministic local database for end-to-end tests:
 * categories and demo listings are (re)seeded, and a known administrator
 * account is created. Never point E2E runs at production.
 */
export default async function globalSetup(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo data for E2E with NODE_ENV=production.");
  }
  if (process.env.SEED_DEMO !== "true") {
    throw new Error(
      "E2E tests need demo data. Set SEED_DEMO=true and DEMO_PASSWORD in .env.",
    );
  }

  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is required.");
  execSync("npm run db:seed", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url, ADMIN_EMAIL: "" },
  });

  const prisma = createPrismaClient({ url });
  try {
    const passwordHash = await hash(ADMIN.password, {
      algorithm: 2,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
      outputLen: 32,
    });

    await prisma.user.upsert({
      where: { email: ADMIN.email },
      update: { passwordHash, role: "ADMIN", status: "ACTIVE", emailVerifiedAt: new Date() },
      create: {
        name: "E2E Administrator",
        email: ADMIN.email,
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        institution: "Brooklyn, NY",
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}
