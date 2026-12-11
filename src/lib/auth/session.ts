import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import type { User } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { cookieSecure } from "@/lib/env";
import { SESSION_COOKIE_NAME, SESSION_TTL_DAYS } from "./constants";
import { generateOpaqueToken, sha256 } from "./tokens";

const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
const LAST_USED_UPDATE_MS = 60 * 60 * 1000;

export async function createSession(userId: string): Promise<void> {
  const token = generateOpaqueToken(32);
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const headerStore = await headers();
  const userAgent = headerStore.get("user-agent")?.slice(0, 300) ?? null;

  await prisma.session.create({
    data: { tokenHash, userId, expiresAt, userAgent },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    expires: expiresAt,
  });
}

/**
 * Loads the signed-in user from the database-backed session.
 * Cached per request so multiple components share one query.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token || token.length < 20 || token.length > 200) return null;

  const tokenHash = sha256(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (session.user.status !== "ACTIVE") {
    await prisma.session
      .deleteMany({ where: { userId: session.userId } })
      .catch(() => {});
    return null;
  }

  if (Date.now() - session.lastUsedAt.getTime() > LAST_USED_UPDATE_MS) {
    await prisma.session
      .update({
        where: { id: session.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {});
  }

  return session.user;
});

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await prisma.session
      .deleteMany({ where: { tokenHash: sha256(token) } })
      .catch(() => {});
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function destroyAllSessionsForUser(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}

/** Redirects visitors who are not signed in. */
export async function requireUser(nextPath = "/dashboard"): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

/** Redirects authenticated users away from auth screens. */
export async function requireGuest(): Promise<void> {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
}

/**
 * Requires an active administrator. Non-admins receive a not-found response
 * so the existence of admin routes is not disclosed.
 */
export async function requireAdmin(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") notFound();
  return user;
}

/** Returns a safe local redirect target, preventing open redirects. */
export function safeNextPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\")) return fallback;
  return value;
}
