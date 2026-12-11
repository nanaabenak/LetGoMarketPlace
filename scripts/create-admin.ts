import { randomBytes } from "node:crypto";
import { createPrismaClient } from "../src/lib/prisma-client";
import { hash } from "@node-rs/argon2";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { appConfig } from "../src/config/app";

const prisma = createPrismaClient();

const ARGON_OPTIONS = {
  algorithm: 2, // Argon2id
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function prompt(question: string, fallback = ""): Promise<string> {
  const rl = createInterface({ input, output });
  try {
    const answer = (await rl.question(question)).trim();
    return answer || fallback;
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envName = process.env.ADMIN_NAME?.trim();
  const envPassword = process.env.ADMIN_PASSWORD;

  const email = envEmail || (await prompt("Admin email address: ")).trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new Error("Enter a valid admin email address.");
  }

  const name = envName || (await prompt("Admin display name: ", "Platform Administrator"));

  let password = envPassword ?? "";
  let generated = false;
  if (!password) {
    password = randomBytes(18).toString("base64url");
    generated = true;
  }
  if (password.length < 12) {
    throw new Error("Admin passwords must be at least 12 characters long.");
  }

  const passwordHash = await hash(password, ARGON_OPTIONS);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      institution: appConfig.institution,
    },
    create: {
      name,
      email,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      institution: appConfig.institution,
    },
    select: { id: true, email: true, name: true },
  });

  console.log(`\n✓ Administrator ready: ${user.name} <${user.email}>`);
  if (generated) {
    console.log("\nGenerated password (shown once — store it securely):");
    console.log(`  ${password}\n`);
  } else {
    console.log("Password was taken from ADMIN_PASSWORD. No password was printed.");
  }
  console.log("Sign in at /login and open /admin. Change this password after first use.");
}

main()
  .catch((error) => {
    console.error(`\n✗ Could not create administrator: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
