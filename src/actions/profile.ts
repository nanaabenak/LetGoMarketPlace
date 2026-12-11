"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { appConfig } from "@/config/app";
import { validatePhoneNumber } from "@/lib/phone";
import { profileSchema } from "@/lib/validation/schemas";
import { deleteStoredObject } from "@/lib/storage";
import type { FormState } from "@/lib/forms";

export async function updateProfileAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Please sign in to update your profile.", requiresAuth: true };
  }

  const parsed = profileSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    institution: String(formData.get("institution") ?? ""),
    whatsappNumber: String(formData.get("whatsappNumber") ?? ""),
    whatsappContactEnabled: formData.get("whatsappContactEnabled") === "on",
    whatsappConsent: formData.get("whatsappConsent") === "on",
    profileImageKey: String(formData.get("profileImageKey") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const data = parsed.data;

  const phone = validatePhoneNumber(data.whatsappNumber, {
    required: data.whatsappContactEnabled,
  });
  if (!phone.ok) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: { whatsappNumber: [phone.error] },
    };
  }

  if (data.profileImageKey && !data.profileImageKey.startsWith(`avatars/${user.id}/`)) {
    return {
      status: "error",
      message: "That profile photo does not belong to your account. Upload it again.",
      fieldErrors: { profileImageKey: ["Invalid profile photo."] },
    };
  }

  const previousImage = user.profileImageUrl;

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        name: data.name,
        institution: data.institution || appConfig.institution,
        whatsappNumber: phone.value || null,
        whatsappContactEnabled: data.whatsappContactEnabled && Boolean(phone.value),
        whatsappConsentAt:
          data.whatsappContactEnabled && data.whatsappConsent && phone.value
            ? (user.whatsappConsentAt ?? new Date())
            : null,
        profileImageUrl: data.profileImageKey || null,
      },
    });
  } catch (error) {
    console.error("[profile] Could not update profile", error);
    return { status: "error", message: "Something went wrong saving your profile. Please try again." };
  }

  if (
    previousImage &&
    previousImage.startsWith("avatars/") &&
    previousImage !== data.profileImageKey
  ) {
    await deleteStoredObject(previousImage);
  }

  revalidatePath("/", "layout");
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/seller");

  return {
    status: "success",
    message: data.whatsappContactEnabled && phone.value
      ? "Profile updated. Buyers can now reach you on WhatsApp."
      : "Profile updated.",
  };
}
