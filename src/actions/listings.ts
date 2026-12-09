"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, safeNextPath } from "@/lib/auth/session";
import { canPublishListings } from "@/lib/auth/verification";
import { canManageListing } from "@/lib/permissions";
import { getStorage } from "@/lib/storage";
import { listingSchema, SELLER_STATUSES } from "@/lib/validation/schemas";
import type { FormState } from "@/lib/forms";
import { rateLimit } from "@/lib/rate-limit";

type FieldErrors = Record<string, string[] | undefined>;

function errorState(message: string, fieldErrors?: FieldErrors): FormState {
  return { status: "error", message, fieldErrors };
}

function parseImageKeys(value: FormDataEntryValue | null): string[] {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function revalidateMarketplace(listingId?: string) {
  revalidatePath("/");
  revalidatePath("/listings");
  revalidatePath("/seller");
  revalidatePath("/dashboard/favourites");
  if (listingId) revalidatePath(`/listings/${listingId}`);
}

async function validateImages(
  keys: string[],
  actorId: string,
  existingKeys: Set<string>,
  listingId?: string,
): Promise<string | null> {
  const unique = Array.from(new Set(keys));
  if (unique.length !== keys.length) {
    return "Please remove duplicate photos and try again.";
  }

  const storage = getStorage();
  for (const key of unique) {
    const owned = existingKeys.has(key) || key.startsWith(`listings/${actorId}/`);
    if (!owned) {
      return "One of the photos is not attached to your account. Please upload it again.";
    }
    const usedElsewhere = await prisma.listingImage.findFirst({
      where: {
        storageKey: key,
        ...(listingId ? { listingId: { not: listingId } } : {}),
      },
      select: { id: true },
    });
    if (usedElsewhere) {
      return "One of the photos is already used by another listing.";
    }
    const exists = await storage.exists(key);
    if (!exists) {
      return "One of the photos could not be found. Please upload it again.";
    }
  }
  return null;
}

export async function createListingAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Please sign in to create a listing.", requiresAuth: true };
  }
  if (!canPublishListings(user)) {
    return {
      status: "error",
      message: "Verify your email address before publishing a listing.",
      requiresVerification: true,
    };
  }

  const limited = rateLimit(`create-listing:${user.id}`, 10, 24 * 60 * 60 * 1000);
  if (!limited.success) {
    return errorState("You've reached the daily listing limit. Please try again tomorrow.");
  }

  const parsed = listingSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    listingType: String(formData.get("listingType") ?? ""),
    price: String(formData.get("price") ?? ""),
    condition: String(formData.get("condition") ?? ""),
    collectionLocation: String(formData.get("collectionLocation") ?? ""),
    imageKeys: parseImageKeys(formData.get("imageKeys")),
  });

  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", parsed.error.flatten().fieldErrors);
  }

  const data = parsed.data;
  const category = await prisma.category.findFirst({
    where: { id: data.categoryId, active: true },
    select: { id: true },
  });
  if (!category) {
    return errorState("Please check the highlighted fields.", {
      categoryId: ["Choose a valid category."],
    });
  }

  const imageError = await validateImages(data.imageKeys, user.id, new Set());
  if (imageError) {
    return errorState(imageError, { imageKeys: [imageError] });
  }

  let listingId: string;
  try {
    const listing = await prisma.$transaction(async (tx) => {
      const created = await tx.listing.create({
        data: {
          sellerId: user.id,
          title: data.title,
          description: data.description,
          categoryId: data.categoryId,
          listingType: data.listingType,
          price:
            data.listingType === "SALE" ? new Prisma.Decimal(data.price) : null,
          condition: data.condition,
          collectionLocation: data.collectionLocation,
          status: "AVAILABLE",
        },
        select: { id: true },
      });
      await tx.listingImage.createMany({
        data: data.imageKeys.map((storageKey, index) => ({
          listingId: created.id,
          storageKey,
          displayOrder: index,
        })),
      });
      return created;
    });
    listingId = listing.id;
  } catch (error) {
    console.error("[listings] Could not create listing", error);
    return errorState("Something went wrong saving your listing. Please try again.");
  }

  revalidateMarketplace(listingId);
  redirect(`/listings/${listingId}?created=1`);
}

export async function updateListingAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Please sign in to edit a listing.", requiresAuth: true };
  }

  const listingId = String(formData.get("listingId") ?? "");
  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: {
      id: true,
      sellerId: true,
      status: true,
      deletedAt: true,
      images: { select: { storageKey: true } },
    },
  });

  if (!listing || listing.deletedAt) notFound();
  if (listing.status === "REMOVED") {
    return errorState("This listing has been removed and can no longer be edited.");
  }
  if (!canManageListing(user, listing)) {
    return errorState("You do not have permission to edit this listing.");
  }

  const parsed = listingSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    listingType: String(formData.get("listingType") ?? ""),
    price: String(formData.get("price") ?? ""),
    condition: String(formData.get("condition") ?? ""),
    collectionLocation: String(formData.get("collectionLocation") ?? ""),
    status: String(formData.get("status") ?? "AVAILABLE"),
    imageKeys: parseImageKeys(formData.get("imageKeys")),
  });

  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", parsed.error.flatten().fieldErrors);
  }

  const data = parsed.data;
  const category = await prisma.category.findFirst({
    where: { id: data.categoryId, active: true },
    select: { id: true },
  });
  if (!category) {
    return errorState("Please check the highlighted fields.", {
      categoryId: ["Choose a valid category."],
    });
  }

  const existingKeys = new Set(listing.images.map((image) => image.storageKey));
  const imageError = await validateImages(data.imageKeys, user.id, existingKeys, listing.id);
  if (imageError) {
    return errorState(imageError, { imageKeys: [imageError] });
  }

  const allowedStatus = (SELLER_STATUSES as readonly string[]).includes(data.status ?? "")
    ? data.status!
    : "AVAILABLE";

  try {
    await prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listing.id },
        data: {
          title: data.title,
          description: data.description,
          categoryId: data.categoryId,
          listingType: data.listingType,
          price:
            data.listingType === "SALE" ? new Prisma.Decimal(data.price) : null,
          condition: data.condition,
          collectionLocation: data.collectionLocation,
          status: allowedStatus,
        },
      });
      await tx.listingImage.deleteMany({ where: { listingId: listing.id } });
      await tx.listingImage.createMany({
        data: data.imageKeys.map((storageKey, index) => ({
          listingId: listing.id,
          storageKey,
          displayOrder: index,
        })),
      });
    });
  } catch (error) {
    console.error("[listings] Could not update listing", error);
    return errorState("Something went wrong saving your changes. Please try again.");
  }

  revalidateMarketplace(listing.id);
  redirect(`/listings/${listing.id}?updated=1`);
}

export async function updateListingStatusAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const listingId = String(formData.get("listingId") ?? "");
  const status = String(formData.get("status") ?? "");
  const returnTo = safeNextPath(String(formData.get("returnTo") ?? ""), "/seller");

  if (!(SELLER_STATUSES as readonly string[]).includes(status)) {
    redirect(returnTo);
  }

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { id: true, sellerId: true, deletedAt: true },
  });
  if (!listing || listing.deletedAt || !canManageListing(user, listing)) {
    notFound();
  }

  await prisma.listing.update({
    where: { id: listing.id },
    data: { status: status as "AVAILABLE" | "RESERVED" | "SOLD" },
  });

  revalidateMarketplace(listing.id);
  redirect(returnTo);
}

export async function deleteListingAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const listingId = String(formData.get("listingId") ?? "");
  const returnTo = safeNextPath(String(formData.get("returnTo") ?? ""), "/seller");

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { id: true, sellerId: true, deletedAt: true },
  });
  if (!listing || listing.deletedAt || !canManageListing(user, listing)) {
    notFound();
  }

  await prisma.listing.update({
    where: { id: listing.id },
    data: { status: "REMOVED", deletedAt: new Date() },
  });

  revalidateMarketplace(listing.id);
  redirect(returnTo);
}
