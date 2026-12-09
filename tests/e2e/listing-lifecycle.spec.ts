import { expect, test } from "@playwright/test";
import { register, uniqueEmail } from "./helpers";

test.describe.configure({ mode: "serial" });

test.describe("listing lifecycle", () => {
  const email = uniqueEmail("seller");
  const password = "Campus1234!";
  const title = "E2E desk lamp for sale";
  let listingUrl = "";

  test("a student can publish a listing", async ({ page }) => {
    await register(page, { name: "Esi Seller", email, password });

    await page.goto("/listings/new");
    await page.getByLabel("Item title").fill(title);
    await page
      .getByLabel("Category")
      .selectOption({ label: "Furniture" });
    await page.getByLabel("Price (GH₵)").fill("75.50");
    await page
      .getByLabel("Description")
      .fill(
        "Adjustable warm desk lamp with a sturdy base. Works perfectly and is ideal for late-night reading in the hostel.",
      );
    await page.getByLabel("Collection location").fill("Hostel block B reception");
    await page.getByRole("button", { name: "Publish listing" }).click();

    await expect(page).toHaveURL(/\/listings\/[^/]+\?created=1/);
    listingUrl = new URL(page.url()).pathname;
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText(/GH₵\s?75\.50/)).toBeVisible();
  });

  test("the listing appears on the seller dashboard and can be edited", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel(/^Password/).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => url.pathname === "/dashboard");

    await page.goto("/seller");
    const row = page.locator("article").filter({ hasText: title });
    await expect(row).toBeVisible();
    await expect(row.getByText("Available", { exact: true })).toBeVisible();

    await page.goto(`${listingUrl}/edit`);
    const titleField = page.getByLabel("Item title");
    await titleField.fill(`${title} (updated)`);
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page).toHaveURL(new RegExp(`${listingUrl.replace(/\//g, "\\/")}\\?updated=1`));
    await expect(
      page.getByRole("heading", { name: `${title} (updated)` }),
    ).toBeVisible();
  });

  test("the seller can mark it sold and then delete it", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel(/^Password/).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => url.pathname === "/dashboard");

    await page.goto("/seller");
    const row = page.locator("article").filter({ hasText: `${title} (updated)` });
    await row.getByRole("button", { name: "Mark sold" }).click();
    await expect(page.locator("article").filter({ hasText: `${title} (updated)` })).toContainText(
      "Sold",
    );

    page.on("dialog", (dialog) => dialog.accept());
    await page
      .locator("article")
      .filter({ hasText: `${title} (updated)` })
      .getByRole("button", { name: "Delete" })
      .click();

    await expect(
      page.locator("article").filter({ hasText: `${title} (updated)` }),
    ).toHaveCount(0);
  });

  test("validation rejects a sale listing without a price", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel(/^Password/).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => url.pathname === "/dashboard");

    await page.goto("/listings/new");
    await page.getByLabel("Item title").fill("Missing price item");
    await page.getByLabel("Category").selectOption({ label: "Electronics" });
    await page
      .getByLabel("Description")
      .fill("A perfectly reasonable description that is definitely long enough.");
    await page.getByLabel("Collection location").fill("Main gate");
    // Skip native required/min checks so the server-side Zod validation is exercised.
    await page
      .locator('form:has(input[name="title"])')
      .evaluate((form: HTMLFormElement) => {
        form.noValidate = true;
      });
    await page.getByRole("button", { name: "Publish listing" }).click();

    await expect(page.getByText("Enter a price for your item.")).toBeVisible();
    await expect(page).toHaveURL(/\/listings\/new/);
  });
});
