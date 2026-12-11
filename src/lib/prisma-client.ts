import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client";

/** Shared by the Next.js server, CLI scripts, and test processes. */
export function createPrismaClient({
  log,
  url = process.env.DATABASE_URL,
}: { log?: Prisma.LogLevel[]; url?: string } = {}) {
  const schema = url ? new URL(url).searchParams.get("schema") ?? undefined : undefined;
  const adapter = new PrismaPg({
    connectionTimeoutMillis: 5_000,
    // The pool is opened only on first use; generation and builds need no live DB.
    get connectionString() {
      if (!url) throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
      return url;
    },
  }, { schema });
  return new PrismaClient({ adapter, log });
}
