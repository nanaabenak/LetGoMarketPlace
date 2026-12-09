"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, safeNextPath } from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";
import {
  adminReportActionSchema,
  adminUserActionSchema,
} from "@/lib/validation/schemas";
import type { FormState } from "@/lib/forms";

async function currentAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return null;
  return user;
}

function revalidateAdmin(listingId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/users");
  revalidatePath("/admin/listings");
  revalidatePath("/");
  revalidatePath("/listings");
  if (listingId) revalidatePath(`/listings/${listingId}`);
}

export async function adminReviewReportAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const admin = await currentAdmin();
  if (!admin) {
    return { status: "error", message: "You do not have permission to perform this action." };
  }

  const parsed = adminReportActionSchema.safeParse({
    reportId: String(formData.get("reportId") ?? ""),
    action: String(formData.get("action") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", message: "Choose a moderation action." };
  }

  const report = await prisma.report.findUnique({
    where: { id: parsed.data.reportId },
    include: { listing: { select: { id: true, title: true } } },
  });
  if (!report) return { status: "error", message: "Report not found." };
  if (report.status !== "OPEN") {
    return { status: "error", message: "This report has already been reviewed." };
  }

  const note = parsed.data.note || null;

  try {
    if (parsed.data.action === "DISMISS") {
      await prisma.report.update({
        where: { id: report.id },
        data: {
          status: "DISMISSED",
          reviewedById: admin.id,
          reviewNote: note,
        },
      });
      await recordAudit({
        actorId: admin.id,
        action: "report.dismissed",
        targetType: "report",
        targetId: report.id,
        metadata: { listingId: report.listingId },
      });
      revalidateAdmin(report.listingId);
      return { status: "success", message: "Report dismissed. The listing remains live." };
    }

    const now = new Date();
    await prisma.$transaction([
      prisma.listing.update({
        where: { id: report.listingId },
        data: { status: "REMOVED", deletedAt: now },
      }),
      prisma.report.update({
        where: { id: report.id },
        data: {
          status: "ACTIONED",
          reviewedById: admin.id,
          reviewNote: note || "Listing removed by a moderator.",
        },
      }),
      prisma.report.updateMany({
        where: {
          listingId: report.listingId,
          status: "OPEN",
          id: { not: report.id },
        },
        data: {
          status: "ACTIONED",
          reviewedById: admin.id,
          reviewNote: "Listing removed by a moderator.",
        },
      }),
    ]);

    await recordAudit({
      actorId: admin.id,
      action: "listing.removed_by_report",
      targetType: "listing",
      targetId: report.listingId,
      metadata: { reportId: report.id, title: report.listing.title },
    });
    revalidateAdmin(report.listingId);
    return {
      status: "success",
      message: `Listing "${report.listing.title}" was removed and its open reports were closed.`,
    };
  } catch (error) {
    console.error("[admin] Could not review report", error);
    return { status: "error", message: "Could not complete the action. Please try again." };
  }
}

export async function adminUserActionAction(formData: FormData): Promise<void> {
  const admin = await currentAdmin();
  if (!admin) notFound();

  const parsed = adminUserActionSchema.safeParse({
    userId: String(formData.get("userId") ?? ""),
    action: String(formData.get("action") ?? ""),
  });
  if (!parsed.success) redirect("/admin/users");

  if (parsed.data.userId === admin.id) {
    redirect("/admin/users?error=self");
  }

  const target = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true, role: true, status: true, email: true },
  });
  if (!target) notFound();

  if (target.role === "ADMIN") {
    // The MVP has no role-management UI; protect other administrators from
    // accidental lock-out. Role changes are handled through the CLI.
    redirect("/admin/users?error=admin");
  }

  const nextStatus =
    parsed.data.action === "REACTIVATE"
      ? "ACTIVE"
      : parsed.data.action === "SUSPEND"
        ? "SUSPENDED"
        : "DEACTIVATED";

  await prisma.user.update({
    where: { id: target.id },
    data: { status: nextStatus },
  });

  if (nextStatus !== "ACTIVE") {
    await prisma.session.deleteMany({ where: { userId: target.id } });
  }

  await recordAudit({
    actorId: admin.id,
    action: `user.${nextStatus.toLowerCase()}`,
    targetType: "user",
    targetId: target.id,
    metadata: { email: target.email },
  });

  revalidateAdmin();
  redirect("/admin/users?updated=1");
}

export async function adminRemoveListingAction(formData: FormData): Promise<void> {
  const admin = await currentAdmin();
  if (!admin) notFound();

  const listingId = String(formData.get("listingId") ?? "");
  const returnTo = safeNextPath(String(formData.get("returnTo") ?? ""), "/admin/listings");

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { id: true, title: true, deletedAt: true },
  });
  if (!listing) notFound();

  if (!listing.deletedAt) {
    await prisma.$transaction([
      prisma.listing.update({
        where: { id: listing.id },
        data: { status: "REMOVED", deletedAt: new Date() },
      }),
      prisma.report.updateMany({
        where: { listingId: listing.id, status: "OPEN" },
        data: {
          status: "ACTIONED",
          reviewedById: admin.id,
          reviewNote: "Listing removed by a moderator.",
        },
      }),
    ]);
  }

  await recordAudit({
    actorId: admin.id,
    action: "listing.removed_by_admin",
    targetType: "listing",
    targetId: listing.id,
    metadata: { title: listing.title },
  });

  revalidateAdmin(listing.id);
  redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}removed=1`);
}
