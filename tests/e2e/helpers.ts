import { expect, type Page } from "@playwright/test";

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Demo1234!";
export const DEMO_USERS = {
  alex: "alex@demo.letgo.local",
  maria: "maria@demo.letgo.local",
  sam: "sam@demo.letgo.local",
} as const;
export const ADMIN = {
  email: "admin@demo.letgo.local",
  password: process.env.E2E_ADMIN_PASSWORD ?? "AdminDemo1234!",
} as const;

export async function login(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

export async function register(
  page: Page,
  details: { name: string; email: string; password: string },
): Promise<void> {
  await page.goto("/register");
  await page.getByLabel("Full name").fill(details.name);
  await page.getByLabel("Email address").fill(details.email);
  await page.getByLabel(/^Password/).fill(details.password);
  await page.getByLabel("Confirm password").fill(details.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/register"));
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL("/");
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10_000)}@demo.letgo.local`;
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}
