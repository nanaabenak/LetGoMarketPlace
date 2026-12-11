"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { appConfig } from "@/config/app";
import { appUrl, allowedEmailDomains, requireEmailVerification } from "@/lib/env";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword, DUMMY_PASSWORD_HASH } from "@/lib/auth/password";
import {
  createSession,
  destroyAllSessionsForUser,
  destroyCurrentSession,
  getCurrentUser,
  safeNextPath,
} from "@/lib/auth/session";
import { generateOpaqueToken, sha256 } from "@/lib/auth/tokens";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/email";
import { recordAudit } from "@/lib/audit";
import { validatePhoneNumber } from "@/lib/phone";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  changePasswordSchema,
  verificationTokenSchema,
} from "@/lib/validation/schemas";
import type { FormState } from "@/lib/forms";

function fieldErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors;
}

function errorState(message: string, errors?: Record<string, string[] | undefined>): FormState {
  return { status: "error", message, fieldErrors: errors };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

async function issueVerification(userId: string, email: string, name: string) {
  const token = generateOpaqueToken(32);
  await prisma.emailVerificationToken.create({
    data: {
      tokenHash: sha256(token),
      userId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  const url = `${appUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  try {
    await sendVerificationEmail(email, name, url);
  } catch (error) {
    console.error("[auth] Could not send verification email", error);
  }
}

export async function registerAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const ip = clientIp(await headers());
  const limited = rateLimit(`register:${ip}`, 30, 60 * 60 * 1000);
  if (!limited.success) {
    return errorState(
      `Too many accounts created from this network. Try again in ${limited.retryAfterSeconds} seconds.`,
    );
  }

  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
    institution: String(formData.get("institution") ?? ""),
    whatsappNumber: String(formData.get("whatsappNumber") ?? ""),
    whatsappContactEnabled: formData.get("whatsappContactEnabled") === "on",
    whatsappConsent: formData.get("whatsappConsent") === "on",
  };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(
      "Please check the highlighted fields.",
      fieldErrors(parsed.error),
    );
  }

  const data = parsed.data;
  const domains = allowedEmailDomains();
  if (domains.length > 0) {
    const domain = data.email.split("@")[1] ?? "";
    if (!domains.includes(domain)) {
      return errorState("Please check the highlighted fields.", {
        email: [
          `Please use an institutional email ending in ${domains
            .map((item) => `@${item}`)
            .join(" or ")}.`,
        ],
      });
    }
  }

  const phone = validatePhoneNumber(data.whatsappNumber, {
    required: data.whatsappContactEnabled,
  });
  if (!phone.ok) {
    return errorState("Please check the highlighted fields.", {
      whatsappNumber: [phone.error],
    });
  }

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true },
  });
  if (existing) {
    return errorState("Please check the highlighted fields.", {
      email: ["An account with this email already exists. Try signing in instead."],
    });
  }

  const passwordHash = await hashPassword(data.password);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        institution: data.institution || appConfig.institution,
        whatsappNumber: phone.value || null,
        whatsappContactEnabled: data.whatsappContactEnabled,
        whatsappConsentAt:
          data.whatsappContactEnabled && data.whatsappConsent
            ? new Date()
            : null,
        emailVerifiedAt: null,
      },
      select: { id: true, email: true, name: true },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return errorState("Please check the highlighted fields.", {
        email: ["An account with this email already exists. Try signing in instead."],
      });
    }
    console.error("[auth] Registration failed", error);
    return errorState("Something went wrong creating your account. Please try again.");
  }

  await issueVerification(user.id, user.email, user.name);
  await recordAudit({ actorId: user.id, action: "auth.register", targetType: "user", targetId: user.id });

  if (requireEmailVerification()) {
    redirect(`/verify-email?email=${encodeURIComponent(user.email)}&sent=1`);
  }

  await createSession(user.id);
  redirect("/dashboard?welcome=1");
}

export async function loginAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const ip = clientIp(await headers());
  const rawEmail = String(formData.get("email") ?? "").trim().toLowerCase();
  const next = safeNextPath(String(formData.get("next") ?? ""));

  const ipLimit = rateLimit(`login-ip:${ip}`, 100, 15 * 60 * 1000);
  const emailLimit = rateLimit(`login-email:${rawEmail}`, 10, 15 * 60 * 1000);
  if (!ipLimit.success || !emailLimit.success) {
    return errorState(
      "Too many sign-in attempts. Please wait a few minutes and try again.",
    );
  }

  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", fieldErrors(parsed.error));
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });

  if (!user) {
    // Spend comparable time to reduce user-enumeration timing signals.
    await verifyPassword(DUMMY_PASSWORD_HASH, parsed.data.password);
    return errorState("Email or password is incorrect.");
  }

  const valid = await verifyPassword(user.passwordHash, parsed.data.password);
  if (!valid) {
    return errorState("Email or password is incorrect.");
  }

  if (user.status === "SUSPENDED") {
    return errorState(
      `This account is suspended. Contact ${appConfig.contactEmail} if you believe this is a mistake.`,
    );
  }
  if (user.status === "DEACTIVATED") {
    return errorState(
      `This account has been deactivated. Contact ${appConfig.contactEmail} for help.`,
    );
  }

  if (requireEmailVerification() && !user.emailVerifiedAt) {
    return {
      status: "error",
      message:
        "Please verify your email address before signing in. Check your inbox for the verification link.",
      requiresVerification: true,
    };
  }

  await createSession(user.id);
  await recordAudit({ actorId: user.id, action: "auth.login", targetType: "user", targetId: user.id });
  redirect(next);
}

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect("/");
}

export async function forgotPasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const ip = clientIp(await headers());
  const parsed = forgotPasswordSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });
  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", fieldErrors(parsed.error));
  }

  const ipLimit = rateLimit(`forgot-ip:${ip}`, 10, 60 * 60 * 1000);
  const emailLimit = rateLimit(`forgot-email:${parsed.data.email}`, 3, 60 * 60 * 1000);

  const successMessage =
    "If an active account exists for that email, we've sent a password reset link. Check your inbox and spam folder.";

  if (!ipLimit.success || !emailLimit.success) {
    return { status: "success", message: successMessage };
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, email: true, name: true, status: true },
  });

  if (user && user.status === "ACTIVE") {
    const token = generateOpaqueToken(32);
    await prisma.passwordResetToken.create({
      data: {
        tokenHash: sha256(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const url = `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`;
    try {
      await sendPasswordResetEmail(user.email, user.name, url);
    } catch (error) {
      console.error("[auth] Could not send password reset email", error);
    }
  }

  return { status: "success", message: successMessage };
}

export async function resetPasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    token: String(formData.get("token") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", fieldErrors(parsed.error));
  }

  const tokenHash = sha256(parsed.data.token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, status: true } } },
  });

  if (
    !record ||
    record.usedAt ||
    record.expiresAt.getTime() < Date.now() ||
    record.user.status !== "ACTIVE"
  ) {
    return errorState(
      "This reset link is invalid or has expired. Request a new link to continue.",
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.session.deleteMany({ where: { userId: record.userId } }),
  ]);

  await recordAudit({
    actorId: record.userId,
    action: "auth.password_reset",
    targetType: "user",
    targetId: record.userId,
  });

  redirect("/login?reset=1");
}

export async function verifyEmailAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = verificationTokenSchema.safeParse(formData.get("token"));
  if (!token.success) {
    return errorState("This verification link is invalid.");
  }

  const tokenHash = sha256(token.data);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, status: true } } },
  });

  if (
    !record ||
    record.usedAt ||
    record.expiresAt.getTime() < Date.now() ||
    record.user.status !== "ACTIVE"
  ) {
    return errorState(
      "This verification link is invalid or has expired. Request a new one below.",
    );
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.emailVerificationToken.deleteMany({
      where: { userId: record.userId, usedAt: null, id: { not: record.id } },
    }),
  ]);

  const current = await getCurrentUser();
  redirect(current ? "/dashboard?verified=1" : "/login?verified=1");
}

export async function resendVerificationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const ip = clientIp(await headers());
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const parsed = forgotPasswordSchema.safeParse({ email });
  if (!parsed.success) {
    return errorState("Enter a valid email address.", fieldErrors(parsed.error));
  }

  const limited = rateLimit(`resend-verify:${ip}:${email}`, 5, 60 * 60 * 1000);
  if (!limited.success) {
    return errorState("Too many requests. Please wait a while before trying again.");
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, status: true, emailVerifiedAt: true },
  });

  if (user && user.status === "ACTIVE" && !user.emailVerifiedAt) {
    await issueVerification(user.id, user.email, user.name);
  }

  return {
    status: "success",
    message: "If that address needs verification, a new link has been sent.",
  };
}

export async function changePasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Please sign in to continue.", requiresAuth: true };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    return errorState("Please check the highlighted fields.", fieldErrors(parsed.error));
  }

  const valid = await verifyPassword(user.passwordHash, parsed.data.currentPassword);
  if (!valid) {
    return errorState("Please check the highlighted fields.", {
      currentPassword: ["Your current password is incorrect."],
    });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });
  await destroyAllSessionsForUser(user.id);
  await createSession(user.id);
  await recordAudit({
    actorId: user.id,
    action: "auth.password_changed",
    targetType: "user",
    targetId: user.id,
  });

  return {
    status: "success",
    message: "Your password has been updated. Other devices have been signed out.",
  };
}
