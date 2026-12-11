import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { createPrismaClient } from "../src/lib/prisma-client";

const prisma = createPrismaClient();

const KEY_PATTERN =
  /^(listings|avatars)\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes locally stored uploads that are no longer referenced by any listing
 * or avatar and are older than 24 hours. Intended as a cron job on the EC2
 * instance. Only supports the local storage driver.
 */
async function main(): Promise<void> {
  if ((process.env.STORAGE_DRIVER || "local") !== "local") {
    console.log(
      "STORAGE_DRIVER is not 'local'. This cleanup script is a no-op for S3; configure an S3 lifecycle rule instead.",
    );
    return;
  }

  const dryRun = process.argv.includes("--dry-run");
  const root = path.resolve(
    process.cwd(),
    process.env.LOCAL_UPLOAD_DIR || "uploads",
  );

  const [images, users] = await Promise.all([
    prisma.listingImage.findMany({ select: { storageKey: true } }),
    prisma.user.findMany({
      where: { profileImageUrl: { not: null } },
      select: { profileImageUrl: true },
    }),
  ]);

  const referenced = new Set<string>();
  for (const image of images) referenced.add(image.storageKey);
  for (const user of users) {
    if (user.profileImageUrl?.startsWith("avatars/")) {
      referenced.add(user.profileImageUrl);
    }
  }

  let removed = 0;
  let skipped = 0;

  async function walk(directory: string, prefix: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }

    for (const entry of entries) {
      const full = path.join(directory, entry.name);
      const key = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(full, key);
        continue;
      }

      if (!KEY_PATTERN.test(key)) {
        skipped += 1;
        continue;
      }
      if (referenced.has(key)) continue;

      const info = await stat(full);
      if (Date.now() - info.mtimeMs < MAX_AGE_MS) {
        skipped += 1;
        continue;
      }

      if (dryRun) {
        console.log(`[dry-run] would delete ${key}`);
      } else {
        await rm(full, { force: true });
        console.log(`deleted ${key}`);
      }
      removed += 1;
    }
  }

  await walk(root, "");

  console.log(
    `\n${dryRun ? "Would remove" : "Removed"} ${removed} orphaned file(s); kept ${skipped} recent or unrecognised file(s).`,
  );
}

main()
  .catch((error) => {
    console.error("Cleanup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
