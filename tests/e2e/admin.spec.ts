import { expect, test } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/prisma-client";
import { ADMIN, DEMO_USERS, login } from "./helpers";

const prisma = createPrismaClient({ url: process.env.TEST_DATABASE_URL });

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe("moderation console", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
  });

  test("an administrator can dismiss an open report with a note", async ({
    page,
  }) => {
    await page.goto("/admin/reports?status=OPEN");
    const review = page.getByRole("link", { name: "Review" }).first();
    await review.click();

    await expect(page).toHaveURL(/\/admin\/reports\/[^/]+$/);
    await page
      .getByLabel("Moderator note")
      .fill("Checked the photos and description — this is a legitimate listing.");
    await page.getByRole("button", { name: /Dismiss report/ }).click();

    await expect(page.getByText("This report has been reviewed")).toBeVisible();
    await expect(page.getByText("Dismissed by E2E Administrator")).toBeVisible();
  });

  test("administrators can search users and listings", async ({ page }) => {
    await page.goto(`/admin/users?q=${encodeURIComponent(DEMO_USERS.sam)}`);
    await expect(page.getByText("Sam Okafor").first()).toBeVisible();

    await page.goto("/admin/listings?q=iPhone");
    await expect(page.getByText("Apple iPhone 13", { exact: false })).toBeVisible();
  });

  test("an administrator can remove a reported listing", async ({ page }) => {
    const seller = await prisma.user.findUniqueOrThrow({
      where: { email: DEMO_USERS.alex },
    });
    const reporter = await prisma.user.findUniqueOrThrow({
      where: { email: DEMO_USERS.sam },
    });
    const category = await prisma.category.findFirstOrThrow();

    const listing = await prisma.listing.create({
      data: {
        sellerId: seller.id,
        categoryId: category.id,
        title: "Moderation test listing",
        description:
          "A listing created by the automated test suite so that removal can be verified without touching seeded demo data.",
        listingType: "SALE",
        price: "10.00",
        condition: "GOOD",
        collectionLocation: "Test collection point",
        status: "AVAILABLE",
        reports: {
          create: {
            reporterId: reporter.id,
            reason: "PROHIBITED",
            description: "Automated moderation test report.",
          },
        },
      },
    });

    await page.goto("/admin/reports?status=OPEN");
    const review = page.getByRole("link", { name: "Review" }).first();
    await review.click();

    await expect(page.getByText("Moderation test listing")).toBeVisible();
    await page.getByRole("button", { name: "Remove listing" }).click();
    await expect(page.getByText("This report has been reviewed")).toBeVisible();

    const removed = await prisma.listing.findUniqueOrThrow({
      where: { id: listing.id },
      select: { status: true, deletedAt: true },
    });
    expect(removed.status).toBe("REMOVED");
    expect(removed.deletedAt).not.toBeNull();
  });
});
