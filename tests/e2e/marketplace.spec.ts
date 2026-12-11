import { expect, test } from "@playwright/test";
import { createPrismaClient } from "../../src/lib/prisma-client";
import { DEMO_PASSWORD, DEMO_USERS, login } from "./helpers";

const prisma = createPrismaClient({ url: process.env.TEST_DATABASE_URL });

test.afterAll(async () => {
  await prisma.$disconnect();
});

async function listingIdByTitle(title: string): Promise<string> {
  const listing = await prisma.listing.findFirstOrThrow({
    where: { title },
    select: { id: true },
  });
  return listing.id;
}

test.describe("marketplace discovery", () => {
  test("the home page and browse page show seeded listings", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /sell what you don.t need/i }),
    ).toBeVisible();
    await expect(page.getByText("Apple iPhone 13", { exact: false })).toBeVisible();

    await page.goto("/listings");
    await expect(
      page.getByRole("heading", { name: /browse listings/i }),
    ).toBeVisible();
    await expect(page.getByText("MacBook Air", { exact: false })).toBeVisible();
  });

  test("search matches titles and ignores unsafe filter values", async ({
    page,
  }) => {
    await page.goto("/listings?q=iphone");
    await expect(page.getByText("Apple iPhone 13", { exact: false })).toBeVisible();
    await expect(page.getByText("Solid Oak Dining Table", { exact: false })).toHaveCount(0);

    await page.goto("/listings?type=AUCTION&sort=not-real&page=-2");
    await expect(page.getByRole("heading", { name: /browse listings/i })).toBeVisible();
  });

  test("category filter narrows the marketplace", async ({ page }) => {
    await page.goto("/listings?category=electronics");
    await expect(page.getByText("Apple iPhone 13", { exact: false })).toBeVisible();
    await expect(page.getByText("Solid Oak Dining Table", { exact: false })).toHaveCount(0);
  });

  test("sold listings are hidden from browse but reachable by direct link", async ({
    page,
  }) => {
    const id = await listingIdByTitle("Adjustable Dumbbell Set (2 × 25 lb)");

    await page.goto("/listings?q=dumbbell");
    await expect(page.getByText("Adjustable Dumbbell Set", { exact: false })).toHaveCount(0);

    await page.goto(`/listings/${id}`);
    await expect(page.getByText("Sold", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Chat with seller on WhatsApp" }),
    ).toHaveCount(0);
  });

  test("members can save and unsave a listing", async ({ page }) => {
    // Alex already has these headphones saved in the seed. Use a buyer who hasn't saved them.
    await login(page, DEMO_USERS.maria, DEMO_PASSWORD);
    const id = await listingIdByTitle(
      "Sony WH-1000XM4 Noise-Cancelling Headphones",
    );

    await page.goto(`/listings/${id}`);
    const save = page.getByRole("button", { name: "Save this item" }).first();
    await save.click();
    await expect(
      page.getByRole("button", { name: "Remove from saved items" }).first(),
    ).toBeVisible();

    await page.goto("/dashboard/favourites");
    await expect(page.getByText("Sony WH-1000XM4", { exact: false })).toBeVisible();

    await page.goto(`/listings/${id}`);
    await page
      .getByRole("button", { name: "Remove from saved items" })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: "Save this item" }).first(),
    ).toBeVisible();
  });

  test("WhatsApp contact reveals a wa.me link only after a signed-in click", async ({
    page,
  }) => {
    const id = await listingIdByTitle(
      "Sony WH-1000XM4 Noise-Cancelling Headphones",
    );

    // Anonymous visitors see the number nowhere and are asked to sign in.
    await page.goto(`/listings/${id}`);
    expect(await page.content()).not.toContain("14155550103");
    expect(await page.content()).not.toContain("415 555 0103");

    await login(page, DEMO_USERS.alex, DEMO_PASSWORD);
    await page.goto(`/listings/${id}`);
    expect(await page.content()).not.toContain("14155550103");

    const [response] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/listings/${id}/whatsapp`) &&
          res.request().method() === "POST",
      ),
      page.getByRole("button", { name: "Chat with seller on WhatsApp" }).click(),
    ]);

    expect(response.status()).toBe(200);
    const payload = (await response.json()) as { url: string };
    expect(payload.url).toMatch(/^https:\/\/wa\.me\/14155550103\?text=/);

    const message = decodeURIComponent(payload.url.split("?text=")[1]);
    expect(message).toContain("Sony WH-1000XM4");
    expect(message).toContain(`/listings/${id}`);
    expect(message).toContain("still available?");
  });

  test("signed-in buyers can see contact options on other sellers' listings", async ({
    page,
  }) => {
    const id = await listingIdByTitle("Apple iPhone 13 128GB — Unlocked");
    await login(page, DEMO_USERS.maria, DEMO_PASSWORD);
    await page.goto(`/listings/${id}`);
    await expect(
      page.getByRole("button", { name: "Chat with seller on WhatsApp" }),
    ).toBeVisible();
  });
});
