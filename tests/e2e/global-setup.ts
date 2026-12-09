import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

/**
 * Prepares a deterministic local database for end-to-end tests:
 * categories and demo listings are (re)seeded, and a known administrator
 * account is created. Never point E2E runs at production.
 */
export default async function globalSetup(): Promise<void> {
  process.loadEnvFile?.(".env");

  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo data for E2E with NODE_ENV=production.");
  }
  if (process.env.SEED_DEMO !== "true") {
    throw new Error(
      "E2E tests need demo data. Set SEED_DEMO=true and DEMO_PASSWORD in .env.",
    );
  }

  execSync("npx prisma db seed", {
    stdio: "inherit",
    env: process.env,
  });

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hash(process.env.E2E_ADMIN_PASSWORD ?? "AdminDemo1234!", {
      algorithm: 2,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
      outputLen: 32,
    });

    await prisma.user.upsert({
      where: { email: "admin@demo.umat.local" },
      update: { passwordHash, role: "ADMIN", status: "ACTIVE", emailVerifiedAt: new Date() },
      create: {
        name: "E2E Administrator",
        email: "admin@demo.umat.local",
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        institution: "University of Mines and Technology",
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}
