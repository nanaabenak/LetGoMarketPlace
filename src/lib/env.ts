import "server-only";

/**
 * Server-side configuration and environment access.
 *
 * This module is intentionally server-only so that secrets such as SMTP
 * credentials and AWS settings never leak into client bundles.
 */

function bool(value: string | undefined, fallback = false): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function csv(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function allowedEmailDomains(): string[] {
  return csv(process.env.ALLOWED_EMAIL_DOMAINS);
}

export function requireEmailVerification(): boolean {
  return bool(process.env.REQUIRE_EMAIL_VERIFICATION, false);
}

export function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE !== undefined && process.env.COOKIE_SECURE !== "") {
    return bool(process.env.COOKIE_SECURE);
  }
  return appUrl().startsWith("https://");
}

export function storageDriverName(): "local" | "s3" {
  return process.env.STORAGE_DRIVER === "s3" ? "s3" : "local";
}

export function localUploadDir(): string {
  return process.env.LOCAL_UPLOAD_DIR || "uploads";
}

export function emailDriverName(): "console" | "smtp" {
  return process.env.EMAIL_DRIVER === "smtp" ? "smtp" : "console";
}

export function appName(): string {
  return process.env.NEXT_PUBLIC_APP_NAME || "UMaT Exchange";
}
