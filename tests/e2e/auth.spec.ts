import { expect, test } from "@playwright/test";
import {
  ADMIN,
  DEMO_PASSWORD,
  DEMO_USERS,
  login,
  register,
  signOut,
  uniqueEmail,
} from "./helpers";

test.describe("authentication", () => {
  test("a new student can register, sign out and sign back in", async ({
    page,
  }) => {
    const email = uniqueEmail("student");
    const password = "Campus1234!";

    await register(page, { name: "Efua Test", email, password });
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Efua Test").first()).toBeVisible();

    await signOut(page);
    await expect(page).toHaveURL("/");

    await login(page, email, password);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("invalid credentials show a clear error without signing in", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(DEMO_USERS.ama);
    await page.getByLabel(/^Password/).fill("WrongPass123");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText(/Email or password is incorrect/)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("protected pages send anonymous visitors to sign in", async ({ page }) => {
    await page.goto("/seller");
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByLabel("Email address")).toBeVisible();

    // Complete the sign-in on the redirected page so the `next` parameter is kept.
    await page.getByLabel("Email address").fill(DEMO_USERS.ama);
    await page.getByLabel(/^Password/).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/seller/);
  });

  test("administrator routes are hidden from regular students", async ({
    page,
  }) => {
    await login(page, DEMO_USERS.ama, DEMO_PASSWORD);
    await page.goto("/admin");
    await expect(page.getByText(/couldn't find that page/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Moderation console" }),
    ).toHaveCount(0);
  });

  test("administrators can open the moderation console", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "Moderation console" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Reports", exact: true })).toBeVisible();
  });
});
