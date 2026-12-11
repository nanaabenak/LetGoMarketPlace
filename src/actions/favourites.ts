"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, safeNextPath } from "@/lib/auth/session";

export type FavouriteActionResult = {
  ok: boolean;
  favourited?: boolean;
  requiresAuth?: boolean;
  error?: string;
};

export async function toggleFavouriteAction(
  listingId: string,
  returnTo = "/listings",
): Promise<FavouriteActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, requiresAuth: true };

  const listing = await prisma.listing.findFirst({
    where: {
      id: listingId,
      deletedAt: null,
      status: { not: "REMOVED" },
      seller: { status: "ACTIVE" },
    },
    select: { id: true },
  });
  if (!listing) return { ok: false, error: "This listing is no longer available." };

  const existing = await prisma.favourite.findUnique({
    where: { userId_listingId: { userId: user.id, listingId } },
    select: { id: true },
  });

  let favourited: boolean;
  if (existing) {
    await prisma.favourite.delete({ where: { id: existing.id } });
    favourited = false;
  } else {
    try {
      await prisma.favourite.create({
        data: { userId: user.id, listingId },
      });
      favourited = true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        favourited = true;
      } else {
        console.error("[favourites] Could not save favourite", error);
        return { ok: false, error: "Could not update your saved items. Please try again." };
      }
    }
  }

  const safeReturn = safeNextPath(returnTo, "/listings");
  revalidatePath(safeReturn);
  revalidatePath("/dashboard/favourites");
  revalidatePath("/dashboard");
  revalidatePath(`/listings/${listingId}`);
  revalidatePath("/listings");

  return { ok: true, favourited };
}
