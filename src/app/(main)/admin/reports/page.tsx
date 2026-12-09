import Link from "next/link";
import { Flag } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { REPORT_REASON_LABELS, REPORT_STATUS_LABELS } from "@/lib/constants";
import { relativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SelectFilter } from "@/components/admin/select-filter";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STATUSES = ["OPEN", "DISMISSED", "ACTIONED"] as const;

export default async function AdminReportsPage({ searchParams }: PageProps) {
  await requireAdmin();
  const params = await searchParams;
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const status = STATUSES.includes(rawStatus as (typeof STATUSES)[number])
    ? (rawStatus as (typeof STATUSES)[number])
    : "";

  const reports = await prisma.report.findMany({
    where: status ? { status } : {},
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      reason: true,
      description: true,
      status: true,
      createdAt: true,
      listing: {
        select: {
          id: true,
          title: true,
          status: true,
          deletedAt: true,
          seller: { select: { name: true, email: true } },
        },
      },
      reporter: { select: { id: true, name: true, email: true } },
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-ink">
            <Flag className="h-5 w-5 text-amber-600" aria-hidden="true" />
            Reports
          </h2>
          <p className="mt-1 text-sm text-muted">
            Review community reports and take action on listings.
          </p>
        </div>
        <form action="/admin/reports" method="get" className="flex items-center gap-2">
          <SelectFilter
            name="status"
            label="Report status"
            defaultValue={status}
            options={[
              { value: "", label: "All reports" },
              ...STATUSES.map((value) => ({
                value,
                label: REPORT_STATUS_LABELS[value],
              })),
            ]}
          />
          <button type="submit" className={buttonVariants({ size: "sm", className: "h-10" })}>
            Filter
          </button>
        </form>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={<Flag className="h-5 w-5" />}
          title="No reports to show"
          description={
            status
              ? "There are no reports with this status."
              : "No community reports have been submitted yet."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <ul className="divide-y divide-line">
            {reports.map((report) => (
              <li key={report.id} className="p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/reports/${report.id}`}
                        className="truncate text-sm font-semibold text-ink hover:text-brand-700"
                      >
                        {report.listing.title}
                      </Link>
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
                      {report.listing.deletedAt ? (
                        <Badge tone="red">Listing removed</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs font-medium text-ink/80">
                      {REPORT_REASON_LABELS[report.reason]}
                    </p>
                    {report.description ? (
                      <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-muted">
                        {report.description}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[11px] text-muted">
                      Reported by {report.reporter.name} ({report.reporter.email}) ·{" "}
                      {relativeTime(report.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/listings/${report.listing.id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      View listing
                    </Link>
                    <Link
                      href={`/admin/reports/${report.id}`}
                      className={buttonVariants({ variant: "primary", size: "sm" })}
                    >
                      {report.status === "OPEN" ? "Review" : "Details"}
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
