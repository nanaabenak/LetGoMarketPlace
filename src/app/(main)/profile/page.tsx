import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  MailCheck,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { resolveAvatarUrl } from "@/lib/users";
import { formatMonthYear } from "@/lib/utils";
import { appConfig } from "@/config/app";
import { ProfileForm } from "@/components/profile/profile-form";
import { ChangePasswordForm } from "@/components/profile/change-password-form";
import { ResendVerificationForm } from "@/components/auth/verify-email-forms";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";

export const metadata: Metadata = { title: "Profile & settings" };

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProfilePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const user = await requireUser("/profile");
  const avatarUrl = await resolveAvatarUrl(user.profileImageUrl);
  const avatarKey =
    user.profileImageUrl?.startsWith("avatars/") ? user.profileImageUrl : null;

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Account
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Profile &amp; settings
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Manage how you appear to other students and how buyers can reach you.
        </p>

        {params.updated === "1" ? (
          <Alert tone="success" className="mt-5">
            Your profile has been updated.
          </Alert>
        ) : null}

        <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Avatar name={user.name} src={avatarUrl} size="lg" />
              <div>
                <p className="text-[15px] font-semibold text-ink">{user.name}</p>
                <p className="text-xs text-muted">{user.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {user.emailVerifiedAt ? (
                <Badge tone="green">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Email verified
                </Badge>
              ) : (
                <Badge tone="amber">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Email unverified
                </Badge>
              )}
              <Badge tone="neutral">
                Member since {formatMonthYear(user.createdAt)}
              </Badge>
            </div>
          </div>

          {!user.emailVerifiedAt ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
                <MailCheck className="h-4 w-4" aria-hidden="true" />
                Verify your email address
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/80">
                Verification helps keep the marketplace trustworthy
                {appConfig.contactEmail
                  ? ` and lets us reach you at ${user.email} about your account.`
                  : "."}
              </p>
              <div className="mt-3">
                <ResendVerificationForm email={user.email} />
              </div>
            </div>
          ) : (
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Your email address is verified.
            </p>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <UserRound className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Public profile
          </h2>
          <p className="mb-5 mt-1 text-sm text-muted">
            Buyers see your name, institution and avatar. Your email address and
            phone number are never displayed publicly.
          </p>
          <ProfileForm
            user={{
              name: user.name,
              institution: user.institution,
              whatsappNumber: user.whatsappNumber,
              whatsappContactEnabled: user.whatsappContactEnabled,
              whatsappConsentAt: user.whatsappConsentAt
                ? user.whatsappConsentAt.toISOString()
                : null,
              avatarKey,
              avatarUrl,
            }}
          />
        </section>

        <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <KeyRound className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Password
          </h2>
          <p className="mb-5 mt-1 text-sm text-muted">
            Use at least 8 characters with a letter and a number. Changing your
            password signs you out of other devices.
          </p>
          <ChangePasswordForm />
        </section>

        <section className="mt-6 rounded-2xl border border-line bg-white p-5 text-xs leading-relaxed text-muted shadow-sm sm:p-6">
          <h2 className="text-sm font-semibold text-ink">Your data</h2>
          <p className="mt-2">
            You can edit or delete your listings at any time from the{" "}
            <Link href="/seller" className="font-semibold text-brand-700 hover:underline">
              seller dashboard
            </Link>
            . For account deletion or data requests, contact{" "}
            <a
              href={`mailto:${appConfig.contactEmail}`}
              className="font-semibold text-brand-700 hover:underline"
            >
              {appConfig.contactEmail}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
