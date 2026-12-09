import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Mail,
  MapPin,
  Package,
  ShieldAlert,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { adminUserActionAction } from "@/actions/admin";
import { resolveAvatarUrl } from "@/lib/users";
import { formatDate, formatMonthYear, relativeTime, cn } from "@/lib/utils";
import {
  ACCOUNT_STATUS_LABELS,
  LISTING_STATUS_LABELS,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  ROLE_LABELS,
} from "@/lib/constants";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = await requireAdmin();

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      institution: true,
      createdAt: true,
      updatedAt: true,
      emailVerifiedAt: true,
      whatsappContactEnabled: true,
      whatsappConsentAt: true,
      profileImageUrl: true,
      _count: { select: { listings: true, reportsMade: true, sessions: true } },
    },
  });

  if (!user) notFound();

  const [listings, reports, avatarUrl] = await Promise.all([
    prisma.listing.findMany({
      where: { sellerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        title: true,
        status: true,
        listingType: true,
        price: true,
        createdAt: true,
        deletedAt: true,
        _count: { select: { reports: true } },
      },
    }),
    prisma.report.findMany({
      where: { reporterId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        reason: true,
        status: true,
        createdAt: true,
        listing: { select: { id: true, title: true } },
      },
    }),
    resolveAvatarUrl(user.profileImageUrl),
  ]);

  const isSelf = user.id === admin.id;
  const isAdminAccount = user.role === "ADMIN";

  return (
    <div className="space-y-6">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All users
      </Link>

      <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <Avatar name={user.name} src={avatarUrl} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-ink">{user.name}</h2>
                <Badge tone={user.role === "ADMIN" ? "brand" : "neutral"}>
                  {ROLE_LABELS[user.role]}
                </Badge>
                <Badge
                  tone={
                    user.status === "ACTIVE"
                      ? "green"
                      : user.status === "SUSPENDED"
                        ? "red"
                        : "neutral"
                  }
                >
                  {ACCOUNT_STATUS_LABELS[user.status]}
                </Badge>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {user.email}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {user.institution ?? "No institution"}
              </p>
              <p className="mt-2 text-[11px] text-muted">
                Joined {formatMonthYear(user.createdAt)} · {user._count.sessions}{" "}
                active session{user._count.sessions === 1 ? "" : "s"} ·{" "}
                {user._count.listings} listing{user._count.listings === 1 ? "" : "s"}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                {user.emailVerifiedAt ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Email verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    Email unverified
                  </span>
                )}
                <span className="text-muted">
                  WhatsApp contact {user.whatsappContactEnabled ? "enabled" : "off"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isSelf && !isAdminAccount ? (
              <>
                {user.status !== "ACTIVE" ? (
                  <form action={adminUserActionAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="action" value="REACTIVATE" />
                    <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Reactivate account
                    </button>
                  </form>
                ) : null}
                {user.status === "ACTIVE" ? (
                  <form action={adminUserActionAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="action" value="SUSPEND" />
                    <ConfirmSubmitButton
                      size="sm"
                      message={`Suspend ${user.name}? They will be signed out immediately.`}
                    >
                      Suspend account
                    </ConfirmSubmitButton>
                  </form>
                ) : null}
                {user.status !== "DEACTIVATED" ? (
                  <form action={adminUserActionAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="action" value="DEACTIVATE" />
                    <ConfirmSubmitButton
                      size="sm"
                      message={`Deactivate ${user.name}? Their listings will be hidden.`}
                    >
                      Deactivate account
                    </ConfirmSubmitButton>
                  </form>
                ) : null}
              </>
            ) : (
              <Alert tone="info" className="max-w-xs text-xs">
                {isSelf
                  ? "This is your own account. Use the CLI to change administrator accounts."
                  : "Administrator accounts are managed through the create-admin CLI."}
              </Alert>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Package className="h-4 w-4 text-brand-600" aria-hidden="true" />
              Listings
            </h3>
            <Link
              href={`/admin/listings?q=${encodeURIComponent(user.email)}`}
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              View all
            </Link>
          </div>
          {listings.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted">
              This user has not listed any items.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {listings.map((listing) => (
                <li key={listing.id} className="flex items-center gap-2 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/listings/${listing.id}`}
                      className={cn(
                        "block truncate text-[13px] font-semibold text-ink hover:text-brand-700",
                        listing.deletedAt && "line-through opacity-60",
                      )}
                    >
                      {listing.title}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {listing.listingType === "FREE"
                        ? "Free"
                        : `GH₵${listing.price?.toString() ?? "—"}`}{" "}
                      · {relativeTime(listing.createdAt)} ·{" "}
                      {listing._count.reports} report
                      {listing._count.reports === 1 ? "" : "s"}
                    </p>
                  </div>
                  <Badge
                    tone={
                      listing.status === "AVAILABLE"
                        ? "green"
                        : listing.status === "RESERVED"
                          ? "amber"
                          : "neutral"
                    }
                  >
                    {LISTING_STATUS_LABELS[listing.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Flag className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Reports made
            </h3>
            <Link
              href="/admin/reports"
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              All reports
            </Link>
          </div>
          {reports.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted">
              This user has not reported any listings.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {reports.map((report) => (
                <li key={report.id} className="px-4 py-2.5">
                  <Link
                    href={`/admin/reports/${report.id}`}
                    className="block truncate text-[13px] font-semibold text-ink hover:text-brand-700"
                  >
                    {report.listing.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {REPORT_REASON_LABELS[report.reason]} ·{" "}
                    {REPORT_STATUS_LABELS[report.status]} ·{" "}
                    {relativeTime(report.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="text-[11px] text-muted">
        Last account update {formatDate(user.updatedAt)}.
      </p>
    </div>
  );
}
