import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Load local defaults without overriding shell or systemd environment variables.
if (existsSync(".env")) process.loadEnvFile(".env");

function migrationUrl(value: string | undefined) {
  if (!value) return undefined;
  const url = new URL(value);
  if (url.searchParams.get("sslmode") !== "verify-full") return value;

  // Prisma Migrate uses Rust's connector; the app uses node-postgres.
  // Translate the CA and strict-TLS options without weakening either client.
  url.searchParams.set("sslmode", "require");
  url.searchParams.set("sslaccept", "strict");
  const ca = url.searchParams.get("sslrootcert");
  if (ca) {
    if (process.platform === "linux") {
      // The Rust connector's sslcert option loads only the first PEM entry.
      // Use the CLI process's OpenSSL trust store for the entire RDS bundle.
      process.env.SSL_CERT_FILE = ca;
      process.env.SSL_CERT_DIR = "";
      url.searchParams.delete("sslcert");
    } else {
      url.searchParams.set("sslcert", ca);
    }
    url.searchParams.delete("sslrootcert");
  }
  return url.toString();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: { url: migrationUrl(process.env.DATABASE_URL) },
});
