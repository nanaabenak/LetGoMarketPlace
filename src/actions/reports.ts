"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { reportSchema } from "@/lib/validation/schemas";
import { rateLimit } from "@/lib/rate-limit";
import type { FormState } from "@/lib/forms";

export async function reportListingAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Please sign in to report a listing.", requiresAuth: true };
  }

  const limited = rateLimit(`report:${user.id}`, 10, 24 * 60 * 60 * 1000);
  if (!limited.success) {
    return { status: "error", message: "You've submitted several reports today. Please try again later." };
  }

  const parsed = reportSchema.safeParse({
    listingId: String(formData.get("listingId") ?? ""),
    reason: String(formData.get("reason") ?? ""),
    description: String(formData.get("description") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const listing = await prisma.listing.findFirst({
    where: {
      id: parsed.data.listingId,
      deletedAt: null,
      status: { not: "REMOVED" },
    },
    select: { id: true, sellerId: true },
  });

  if (!listing) {
    return { status: "error", message: "This listing could not be found." };
  }

  if (listing.sellerId === user.id) {
    return { status: "error", message: "You cannot report your own listing." };
  }

  const existing = await prisma.report.findFirst({
    where: {
      reporterId: user.id,
      listingId: listing.id,
      status: "OPEN",
    },
    select: { id: true },
  });

  if (existing) {
    return {
      status: "error",
      message: "You already have an open report for this listing. Our team is reviewing it.",
    };
  }

  try {
    await prisma.report.create({
      data: {
        reporterId: user.id,
        listingId: listing.id,
        reason: parsed.data.reason,
        description: parsed.data.description || null,
      },
    });
  } catch (error) {
    console.error("[reports] Could not create report", error);
    return { status: "error", message: "Could not submit your report. Please try again." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  revalidatePath(`/listings/${listing.id}`);

  redirect(`/listings/${listing.id}?reported=1`);
}
