import "server-only";
import { imageUrl } from "@/lib/storage";

/**
 * Resolves a user's profile image to a display URL. Uploaded avatars are
 * stored as storage keys (`avatars/<userId>/...`); legacy/external URLs are
 * returned as-is.
 */
export async function resolveAvatarUrl(
  value: string | null | undefined,
): Promise<string | null> {
  if (!value) return null;
  if (value.startsWith("avatars/")) return imageUrl(value);
  if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("/")) {
    return value;
  }
  return null;
}
