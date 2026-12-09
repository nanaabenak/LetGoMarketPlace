import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  ResendVerificationForm,
  VerifyEmailForm,
} from "@/components/auth/verify-email-forms";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Verify your email" };

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function VerifyEmailPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;
  const email = Array.isArray(params.email) ? params.email[0] : (params.email ?? "");
  const sent = params.sent === "1";

  return (
    <AuthShell
      eyebrow="One last step"
      title={token ? "Verify your email address" : "Check your inbox"}
      description={
        token
          ? "Confirm this is your email address to finish setting up your account."
          : "Email verification keeps the marketplace trustworthy and helps us reach you about your account."
      }
      footer={
        <p className="text-center text-sm text-muted">
          <Link href="/login" className="font-semibold text-brand-700 underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    >
      <div className="space-y-5">
        {sent && !token ? (
          <Alert tone="success">
            We&apos;ve sent a verification link
            {email ? (
              <>
                {" "}
                to <strong>{email}</strong>
              </>
            ) : null}
            . It expires in 24 hours.
          </Alert>
        ) : null}

        {token ? (
          <VerifyEmailForm token={token} />
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-line bg-white p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <MailCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="text-sm leading-relaxed text-muted">
              <p className="font-semibold text-ink">Didn&apos;t get the email?</p>
              <p className="mt-1">
                Check your spam folder, confirm the address below, or request a new
                link. In local development, verification links are printed in the
                server terminal.
              </p>
            </div>
          </div>
        )}

        <div className="border-t border-line pt-5">
          <p className="mb-3 text-[13px] font-semibold text-ink">
            Need a new verification link?
          </p>
          <ResendVerificationForm email={email} />
        </div>
      </div>
    </AuthShell>
  );
}
