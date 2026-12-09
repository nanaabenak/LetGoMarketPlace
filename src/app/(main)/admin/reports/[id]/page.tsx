import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Flag,
  ShieldAlert,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import {
  LISTING_STATUS_LABELS,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
} from "@/lib/constants";
import { formatDateTime, relativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { AdminReportReviewForm } from "@/components/admin/report-review-form";

export const dynamic = "force-dynamic";

export default async function AdminReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin();

  const report = await prisma.report.findUnique({
    where: { id },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          status: true,
          deletedAt: true,
          listingType: true,
          price: true,
          category: { select: { name: true } },
          seller: { select: { id: true, name: true, email: true } },
        },
      },
      reporter: { select: { id: true, name: true, email: true, createdAt: true } },
      reviewedBy: { select: { name: true } },
    },
  });

  if (!report) notFound();

  const isOpen = report.status === "OPEN";

  return (
    <div className="space-y-6">
      <Link
        href="/admin/reports"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All reports
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-ink">
          <Flag className="h-5 w-5 text-amber-600" aria-hidden="true" />
          {REPORT_REASON_LABELS[report.reason]}
        </h2>
        <Badge
          tone={
            report.status === "OPEN"
              ? "amber"
              : report.status === "ACTIONED"
                ? "green"
                : "neutral"
          }
        >
          {REPORT_STATUS_LABELS[report.status]}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-ink">Report details</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink/85">
              {report.description || "No additional details were provided."}
            </p>
            <p className="mt-3 text-[11px] text-muted">
              Submitted {formatDateTime(report.createdAt)} (
              {relativeTime(report.createdAt)}) by {report.reporter.name} (
              {report.reporter.email}).
            </p>
          </section>

          <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Reported listing</h3>
              <Link
                href={`/listings/${report.listing.id}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Open listing
              </Link>
            </div>
            <p className="mt-2 text-[15px] font-semibold text-ink">
              {report.listing.title}
            </p>
            <p className="mt-1 text-xs text-muted">
              {report.listing.category.name} ·{" "}
              {report.listing.listingType === "FREE"
                ? "Free"
                : `GH₵${report.listing.price?.toString() ?? "—"}`}{" "}
              · Seller {report.listing.seller.name} ({report.listing.seller.email})
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge
                tone={
                  report.listing.status === "AVAILABLE"
                    ? "green"
                    : report.listing.status === "RESERVED"
                      ? "amber"
                      : "neutral"
                }
              >
                {LISTING_STATUS_LABELS[report.listing.status]}
              </Badge>
              {report.listing.deletedAt ? (
                <Badge tone="red">Removed from marketplace</Badge>
              ) : null}
              <Link
                href={`/admin/users/${report.listing.seller.id}`}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                View seller account
              </Link>
            </div>
          </section>

          {isOpen ? (
            <section className="rounded-xl border border-amber-200 bg-amber-50/40 p-5">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Take action
              </h3>
              <p className="mb-4 mt-1 text-xs leading-relaxed text-muted">
                Dismiss the report if the listing follows the rules, or remove the
                listing if it breaks them. The seller is not told who reported them.
              </p>
              <AdminReportReviewForm reportId={report.id} />
            </section>
          ) : (
            <section className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                This report has been reviewed
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-emerald-900/80">
                {REPORT_STATUS_LABELS[report.status]}
                {report.reviewedBy ? ` by ${report.reviewedBy.name}` : ""}
                {report.reviewNote ? ` — ${report.reviewNote}` : "."}
              </p>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-line bg-white p-4 text-xs shadow-sm">
            <h3 className="text-sm font-semibold text-ink">Reporter</h3>
            <p className="mt-2 font-semibold text-ink">{report.reporter.name}</p>
            <p className="text-muted">{report.reporter.email}</p>
            <p className="mt-1 text-[11px] text-muted">
              Member since {formatDateTime(report.reporter.createdAt)}
            </p>
            <Link
              href={`/admin/users/${report.reporter.id}`}
              className="mt-3 inline-block font-semibold text-brand-700 hover:underline"
            >
              View account
            </Link>
          </div>

          <div className="rounded-xl border border-line bg-white p-4 text-xs leading-relaxed text-muted shadow-sm">
            <h3 className="text-sm font-semibold text-ink">Moderation guidance</h3>
            <ul className="mt-2 space-y-1.5">
              <li>Remove listings that are illegal, unsafe or clearly fraudulent.</li>
              <li>Dismiss reports that are mistaken or malicious after checking.</li>
              <li>Record a short note so other moderators understand the decision.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
