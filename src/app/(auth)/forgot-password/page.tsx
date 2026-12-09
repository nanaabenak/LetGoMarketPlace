import type { Metadata } from "next";
import Link from "next/link";
import { requireGuest } from "@/lib/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage() {
  await requireGuest();

  return (
    <AuthShell
      eyebrow="Account help"
      title="Forgot your password?"
      description="Enter the email address on your account and we'll send a reset link."
      footer={
        <p className="text-center text-sm text-muted">
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-brand-700 underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
