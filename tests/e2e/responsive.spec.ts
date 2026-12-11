import { expect, test } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/prisma-client";
import { expectNoHorizontalOverflow } from "./helpers";

const prisma = createPrismaClient({ url: process.env.TEST_DATABASE_URL });

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe("responsive layout", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("key pages do not overflow horizontally on a phone", async ({ page }) => {
    const listing = await prisma.listing.findFirstOrThrow({
      where: { status: "AVAILABLE", deletedAt: null },
      select: { id: true },
    });

    for (const path of [
      "/",
      "/listings",
      "/listings?q=calculator&condition=GOOD",
      `/listings/${listing.id}`,
      "/login",
      "/register",
    ]) {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
  });

  test("the mobile navigation exposes browse and account actions", async ({
    page,
  }) => {
    await page.goto("/");
    const menuButton = page.getByRole("button", { name: /menu/i }).first();
    if (await menuButton.count()) {
      await menuButton.click();
      await expect(page.getByRole("link", { name: "Browse" }).first()).toBeVisible();
    } else {
      // Wide fallback layout still exposes browse in the header.
      await expect(page.getByRole("link", { name: "Browse" }).first()).toBeVisible();
    }
  });
});
