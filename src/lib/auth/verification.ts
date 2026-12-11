import "server-only";
import type { User } from "@/generated/prisma/client";
import { requireEmailVerification } from "@/lib/env";

/**
 * Email verification is configurable. When enabled, users must verify their
 * address before publishing listings.
 */
export function canPublishListings(user: Pick<User, "emailVerifiedAt">): boolean {
  return !requireEmailVerification() || Boolean(user.emailVerifiedAt);
}
