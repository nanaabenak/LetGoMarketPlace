import Link from "next/link";
import { Search, ShieldCheck, UserCog, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { adminUserActionAction } from "@/actions/admin";
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from "@/lib/constants";
import { formatDate, relativeTime } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { inputClassName, selectClassName } from "@/components/ui/form";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STATUSES = ["ACTIVE", "SUSPENDED", "DEACTIVATED"] as const;

export default async function AdminUsersPage({ searchParams }: PageProps) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? "";
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const status = STATUSES.includes(rawStatus as (typeof STATUSES)[number])
    ? (rawStatus as (typeof STATUSES)[number])
    : "";

  const users = await prisma.user.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(status ? { status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      institution: true,
      createdAt: true,
      emailVerifiedAt: true,
      _count: { select: { listings: true, reportsMade: true } },
    },
  });

  const errorMessage =
    params.error === "self"
      ? "You cannot change your own account status."
      : params.error === "admin"
        ? "Administrator accounts cannot be suspended or deactivated from this screen."
        : null;

  return (
    <div className="space-y-5">
      {errorMessage ? <Alert tone="error">{errorMessage}</Alert> : null}
      {params.updated === "1" ? (
        <Alert tone="success">The account status has been updated.</Alert>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-ink">
            <Users className="h-5 w-5 text-brand-600" aria-hidden="true" />
            Students &amp; accounts
          </h2>
          <p className="mt-1 text-sm text-muted">
            {users.length} account{users.length === 1 ? "" : "s"} shown
            {status ? ` · ${ACCOUNT_STATUS_LABELS[status]}` : ""}
          </p>
        </div>
      </div>

      <form
        action="/admin/users"
        method="get"
        className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3 shadow-sm sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <label htmlFor="admin-user-search" className="sr-only">
            Search users
          </label>
          <input
            id="admin-user-search"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search name or email…"
            className={cn(inputClassName, "h-10 pl-9")}
          />
        </div>
        <div className="flex gap-2">
          <label htmlFor="admin-user-status" className="sr-only">
            Account status
          </label>
          <select
            id="admin-user-status"
            name="status"
            defaultValue={status}
            className={cn(selectClassName, "h-10 w-auto")}
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {ACCOUNT_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonVariants({ size: "sm", className: "h-10" })}>
            Filter
          </button>
        </div>
      </form>

      {users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No matching accounts"
          description="Try a different search term or status filter."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <ul className="divide-y divide-line">
            {users.map((user) => {
              const isSelf = user.id === admin.id;
              const isAdminAccount = user.role === "ADMIN";
              return (
                <li key={user.id} className="p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/users/${user.id}`}
                          className="truncate text-sm font-semibold text-ink hover:text-brand-700"
                        >
                          {user.name}
                        </Link>
                        {isSelf ? <Badge tone="brand">You</Badge> : null}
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
                        {user.emailVerifiedAt ? (
                          <Badge tone="green">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            Verified
                          </Badge>
                        ) : (
                          <Badge tone="amber">Unverified</Badge>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-muted">
                        {user.email} · {user.institution ?? "No institution"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {user._count.listings} listing
                        {user._count.listings === 1 ? "" : "s"} ·{" "}
                        {user._count.reportsMade} report
                        {user._count.reportsMade === 1 ? "" : "s"} · joined{" "}
                        {formatDate(user.createdAt)} ({relativeTime(user.createdAt)})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isSelf && !isAdminAccount ? (
                        <>
                          {user.status !== "ACTIVE" ? (
                            <UserAction
                              userId={user.id}
                              action="REACTIVATE"
                              label="Reactivate"
                              tone="outline"
                            />
                          ) : null}
                          {user.status === "ACTIVE" ? (
                            <UserAction
                              userId={user.id}
                              action="SUSPEND"
                              label="Suspend"
                              tone="dangerOutline"
                              message={`Suspend ${user.name}? They will be signed out and cannot publish.`}
                            />
                          ) : null}
                          {user.status !== "DEACTIVATED" ? (
                            <UserAction
                              userId={user.id}
                              action="DEACTIVATE"
                              label="Deactivate"
                              tone="dangerOutline"
                              message={`Deactivate ${user.name}? They will be signed out and their listings hidden.`}
                            />
                          ) : null}
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                          <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                          Managed via CLI
                        </span>
                      )}
                      <Link
                        href={`/admin/users/${user.id}`}
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        View
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function UserAction({
  userId,
  action,
  label,
  tone,
  message,
}: {
  userId: string;
  action: "SUSPEND" | "DEACTIVATE" | "REACTIVATE";
  label: string;
  tone: "outline" | "dangerOutline";
  message?: string;
}) {
  return (
    <form action={adminUserActionAction}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="action" value={action} />
      <ConfirmSubmitButton
        variant={tone}
        size="sm"
        message={message ?? "Apply this account change?"}
      >
        {label}
      </ConfirmSubmitButton>
    </form>
  );
}
