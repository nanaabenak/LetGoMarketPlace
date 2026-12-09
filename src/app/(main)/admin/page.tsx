import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Flag,
  Package,
  ShieldAlert,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { relativeTime } from "@/lib/utils";
import { REPORT_REASON_LABELS, REPORT_STATUS_LABELS } from "@/lib/constants";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [
    totalUsers,
    activeUsers,
    activeListings,
    openReports,
    soldListings,
    recentReports,
    recentAudit,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.listing.count({ where: { deletedAt: null, status: { in: ["AVAILABLE", "RESERVED"] } } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.listing.count({ where: { deletedAt: null, status: "SOLD" } }),
    prisma.report.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        reason: true,
        status: true,
        createdAt: true,
        listing: { select: { id: true, title: true } },
        reporter: { select: { name: true } },
      },
    }),
    prisma.auditLog.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Open reports"
          value={openReports}
          icon={<Flag className="h-5 w-5" />}
          hint={openReports === 0 ? "All clear" : "Need review"}
          className={openReports > 0 ? "border-amber-200 bg-amber-50/40" : undefined}
        />
        <StatCard
          label="Live listings"
          value={activeListings}
          icon={<Package className="h-5 w-5" />}
          hint={`${soldListings} sold`}
        />
        <StatCard
          label="Students"
          value={activeUsers}
          icon={<Users className="h-5 w-5" />}
          hint={`${totalUsers} total accounts`}
        />
        <StatCard
          label="Moderation"
          value={recentAudit.length > 0 ? "Active" : "Quiet"}
          icon={<CheckCircle2 className="h-5 w-5" />}
          hint="Audit log recording"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Flag className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Latest reports
            </h2>
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentReports.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <ShieldAlert className="mx-auto h-7 w-7 text-brand-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-ink">No reports yet</p>
              <p className="mt-1 text-xs text-muted">
                Reported listings will appear here for review.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {recentReports.map((report) => (
                <li key={report.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/admin/reports/${report.id}`}
                      className="block truncate text-[13px] font-semibold text-ink hover:text-brand-700"
                    >
                      {report.listing.title}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {REPORT_REASON_LABELS[report.reason]} · reported by{" "}
                      {report.reporter.name} · {relativeTime(report.createdAt)}
                    </p>
                  </div>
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
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Recent activity</h2>
          </div>
          {recentAudit.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted">
              No moderation activity recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {recentAudit.map((entry) => (
                <li key={entry.id} className="px-4 py-2.5">
                  <p className="truncate text-[12px] font-semibold text-ink">
                    {entry.action}
                  </p>
                  <p className="truncate text-[11px] text-muted">
                    {entry.actor?.name ?? "System"} · {relativeTime(entry.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/reports" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Review reports
        </Link>
        <Link href="/admin/listings" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Manage listings
        </Link>
        <Link href="/admin/users" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Manage users
        </Link>
      </div>
    </div>
  );
}
