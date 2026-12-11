import { z } from "zod";
import { appConfig } from "@/config/app";

export const LISTING_TYPES = ["SALE", "FREE"] as const;
export const CONDITIONS = ["NEW", "LIKE_NEW", "GOOD", "FAIR"] as const;
export const SELLER_STATUSES = ["AVAILABLE", "RESERVED", "SOLD"] as const;
export const REPORT_REASONS = [
  "MISLEADING",
  "INAPPROPRIATE",
  "SUSPICIOUS",
  "PROHIBITED",
  "OTHER",
] as const;

function requiredText(message: string) {
  return z.string({ error: (issue) => issue.input === undefined ? message : undefined });
}

const confirmPasswordSchema = z.string().min(1, "Confirm your password.").max(128);
const maxImageKeyLength = 400;

// The uploader sends one JSON field containing plain storage keys, not files.
// Bound parsing separately from the Server Action request-body limit.
export function decodeListingImageKeys(value: FormDataEntryValue | null): unknown {
  if (value === null) return [];
  const maxEncodedLength = appConfig.maxImagesPerListing * (maxImageKeyLength + 3) + 32;
  if (typeof value !== "string" || value.length > maxEncodedLength) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

export const emailSchema = requiredText("Enter your email address.")
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address.")
  .max(254, "That email address is too long.")
  .pipe(z.email("Enter a valid email address."));

export const passwordSchema = requiredText("Enter a password.")
  .min(8, "Use at least 8 characters.")
  .max(128, "Passwords cannot be longer than 128 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const nameSchema = requiredText("Enter your full name.")
  .trim()
  .min(2, "Enter your full name.")
  .max(80, "Name is too long.");

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: confirmPasswordSchema,
    institution: z
      .string()
      .trim()
      .max(160, "Institution name is too long.")
      .optional()
      .default(""),
    whatsappNumber: z.string().trim().max(30).optional().default(""),
    whatsappContactEnabled: z.boolean().optional().default(false),
    whatsappConsent: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
    if (data.whatsappContactEnabled && !data.whatsappNumber) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsappNumber"],
        message: "Enter a WhatsApp number to enable contact.",
      });
    }
    if (data.whatsappContactEnabled && !data.whatsappConsent) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsappConsent"],
        message: "Please agree to be contacted on WhatsApp.",
      });
    }
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const verificationTokenSchema = z.string().min(1).max(128);

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20, "This reset link is invalid.").max(128, "This reset link is invalid."),
    password: passwordSchema,
    confirmPassword: confirmPasswordSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const profileSchema = z
  .object({
    name: nameSchema,
    institution: z
      .string()
      .trim()
      .max(160, "Institution name is too long.")
      .optional()
      .default(""),
    whatsappNumber: z.string().trim().max(30).optional().default(""),
    whatsappContactEnabled: z.boolean().optional().default(false),
    whatsappConsent: z.boolean().optional().default(false),
    profileImageKey: z
      .string()
      .trim()
      .max(400)
      .regex(/^$|^avatars\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/, "Invalid image.")
      .optional()
      .default(""),
  })
  .superRefine((data, ctx) => {
    if (data.whatsappContactEnabled && !data.whatsappNumber) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsappNumber"],
        message: "Enter a WhatsApp number to enable contact.",
      });
    }
    if (data.whatsappContactEnabled && !data.whatsappConsent) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsappConsent"],
        message: "Please agree to be contacted on WhatsApp.",
      });
    }
  });

const pricePattern = /^\d{1,7}(\.\d{1,2})?$/;

export const listingSchema = z
  .object({
    title: requiredText("Enter an item title.")
      .trim()
      .min(3, "Use at least 3 characters.")
      .max(120, "Keep the title under 120 characters."),
    description: requiredText("Describe the item.")
      .trim()
      .min(20, "Add a little more detail (at least 20 characters).")
      .max(5000, "Description is too long."),
    categoryId: z.string().trim().min(1, "Choose a category.").max(160, "Choose a category."),
    listingType: z.enum(LISTING_TYPES, {
      error: "Choose whether the item is for sale or free.",
    }),
    price: z.string().trim().max(20).optional().default(""),
    condition: z.enum(CONDITIONS, {
      error: "Choose the item condition.",
    }),
    collectionLocation: requiredText("Add a collection location.")
      .trim()
      .min(3, "Add a collection location.")
      .max(160, "Keep the location under 160 characters."),
    status: z.enum(SELLER_STATUSES).optional(),
    imageKeys: z
      .array(
        z
          .string("Invalid image reference.")
          .max(maxImageKeyLength, "Invalid image reference.")
          .regex(
            /^listings\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/,
            "Invalid image reference.",
          ),
        { error: "Invalid image reference." },
      )
      .max(appConfig.maxImagesPerListing, `You can upload up to ${appConfig.maxImagesPerListing} photos.`),
  })
  .superRefine((data, ctx) => {
    if (data.listingType === "SALE") {
      if (!data.price) {
        ctx.addIssue({
          code: "custom",
          path: ["price"],
          message: "Enter a price for your item.",
        });
      } else if (!pricePattern.test(data.price)) {
        ctx.addIssue({
          code: "custom",
          path: ["price"],
          message: "Enter a valid price with up to 2 decimal places.",
        });
      } else {
        const value = Number(data.price);
        if (!(value > 0)) {
          ctx.addIssue({
            code: "custom",
            path: ["price"],
            message: "Price must be greater than zero. Choose Free for giveaways.",
          });
        } else if (value > 1_000_000) {
          ctx.addIssue({
            code: "custom",
            path: ["price"],
            message: "Price is too high. Contact support for assistance.",
          });
        }
      }
    }
  });

export const reportSchema = z
  .object({
    listingId: z.string().trim().min(1).max(160),
    reason: z.enum(REPORT_REASONS, {
      error: "Choose a reason for the report.",
    }),
    description: z.string().trim().max(1000, "Keep details under 1000 characters.").optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.reason === "OTHER" && data.description.length < 10) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "Please explain your concern (at least 10 characters).",
      });
    }
  });

export const adminReportActionSchema = z.object({
  reportId: z.string().min(1).max(160),
  action: z.enum(["DISMISS", "REMOVE_LISTING"]),
  note: z.string().trim().max(1000).optional().default(""),
});

export const adminUserActionSchema = z.object({
  userId: z.string().min(1).max(160),
  action: z.enum(["SUSPEND", "DEACTIVATE", "REACTIVATE"]),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(128),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password.").max(128),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ListingInput = z.infer<typeof listingSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
