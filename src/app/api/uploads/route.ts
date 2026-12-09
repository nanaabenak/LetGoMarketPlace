import { randomUUID } from "node:crypto";
import { appConfig } from "@/config/app";
import { getCurrentUser } from "@/lib/auth/session";
import { imageUrl, getStorage } from "@/lib/storage";
import { detectImageMime, extensionForMime } from "@/lib/image-type";
import { isSameOriginRequest, jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Authenticated image upload endpoint. Files are validated by magic bytes,
 * size and count before being written through the storage abstraction.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return jsonError("Request rejected.", 403);
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Please sign in to upload photos.", 401);
  }

  const limited = rateLimit(`upload:${user.id}`, 60, 60 * 60 * 1000);
  if (!limited.success) {
    return jsonError("Too many uploads. Please wait a little while.", 429, {
      retryAfter: limited.retryAfterSeconds,
    });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError("Invalid upload request.", 400);
  }

  const kind = formData.get("kind") === "avatar" ? "avatar" : "listing";
  const rawFiles =
    kind === "avatar"
      ? [formData.get("file")].filter(Boolean)
      : formData.getAll("files").filter(Boolean);

  const files = rawFiles.filter((item): item is File => item instanceof File);
  if (files.length === 0) {
    return jsonError("Choose at least one photo to upload.", 400);
  }
  if (kind === "avatar" && files.length !== 1) {
    return jsonError("Upload one profile photo at a time.", 400);
  }
  if (kind === "listing" && files.length > appConfig.maxImagesPerListing) {
    return jsonError(
      `You can upload up to ${appConfig.maxImagesPerListing} photos at once.`,
      400,
    );
  }

  const storage = getStorage();
  const uploaded: { key: string; url: string; contentType: string; size: number }[] = [];
  const folder = kind === "avatar" ? "avatars" : "listings";
  const safeUserId = user.id.replace(/[^a-zA-Z0-9_-]/g, "");

  for (const file of files) {
    if (file.size === 0) {
      return jsonError("One of the files is empty.", 400);
    }
    if (file.size > appConfig.maxImageBytes) {
      return jsonError(
        `Each photo must be smaller than ${Math.round(appConfig.maxImageBytes / (1024 * 1024))} MB.`,
        413,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageMime(buffer) as
      | "image/jpeg"
      | "image/png"
      | "image/webp"
      | null;
    if (!detected || !appConfig.allowedImageMimeTypes.includes(detected)) {
      return jsonError(
        "Only JPEG, PNG or WebP images are allowed.",
        415,
      );
    }

    const extension = extensionForMime(detected);
    if (!extension) return jsonError("Unsupported image type.", 415);

    const key = `${folder}/${safeUserId}/${randomUUID()}.${extension}`;
    try {
      await storage.put(key, buffer, detected);
    } catch (error) {
      console.error("[uploads] Could not store file", error);
      return jsonError("Could not store that photo. Please try again.", 500);
    }

    uploaded.push({
      key,
      url: (await imageUrl(key)) ?? `/media/${key}`,
      contentType: detected,
      size: file.size,
    });
  }

  return Response.json(
    { files: uploaded },
    { headers: { "Cache-Control": "no-store" } },
  );
}
