import Link from "next/link";
import { Package, Search, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { adminRemoveListingAction } from "@/actions/admin";
import { LISTING_STATUS_LABELS } from "@/lib/constants";
import { relativeTime } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/form";
import { SelectFilter } from "@/components/admin/select-filter";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STATUSES = ["AVAILABLE", "RESERVED", "SOLD", "REMOVED"] as const;

export default async function AdminListingsPage({ searchParams }: PageProps) {
  await requireAdmin();
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? "";
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const status = STATUSES.includes(rawStatus as (typeof STATUSES)[number])
    ? (rawStatus as (typeof STATUSES)[number])
    : "";

  const listings = await prisma.listing.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { seller: { email: { contains: q, mode: "insensitive" } } },
              { seller: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
      ...(status ? { status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      title: true,
      listingType: true,
      price: true,
      status: true,
      createdAt: true,
      deletedAt: true,
      seller: { select: { id: true, name: true, email: true, status: true } },
      category: { select: { name: true } },
      _count: { select: { reports: true, favourites: true } },
    },
  });

  const queryString = new URLSearchParams({
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
  }).toString();
  const returnTo = queryString ? `/admin/listings?${queryString}` : "/admin/listings";

  return (
    <div className="space-y-5">
      {params.removed === "1" ? (
        <Alert tone="success">The listing has been removed from the marketplace.</Alert>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-ink">
            <Package className="h-5 w-5 text-brand-600" aria-hidden="true" />
            Listings
          </h2>
          <p className="mt-1 text-sm text-muted">
            {listings.length} listing{listings.length === 1 ? "" : "s"} shown
          </p>
        </div>
      </div>

      <form
        action="/admin/listings"
        method="get"
        className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3 shadow-sm sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <label htmlFor="admin-listing-search" className="sr-only">
            Search listings
          </label>
          <input
            id="admin-listing-search"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search title, seller name or email…"
            className={cn(inputClassName, "h-10 pl-9")}
          />
        </div>
        <div className="flex gap-2">
          <SelectFilter
            name="status"
            label="Listing status"
            defaultValue={status}
            options={[
              { value: "", label: "All statuses" },
              ...STATUSES.map((value) => ({
                value,
                label: LISTING_STATUS_LABELS[value],
              })),
            ]}
          />
          <button type="submit" className={buttonVariants({ size: "sm", className: "h-10" })}>
            Filter
          </button>
        </div>
      </form>

      {listings.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No matching listings"
          description="Try a different search term or status filter."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <ul className="divide-y divide-line">
            {listings.map((listing) => (
              <li key={listing.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/listings/${listing.id}`}
                      className={cn(
                        "truncate text-sm font-semibold text-ink hover:text-brand-700",
                        listing.deletedAt && "text-muted line-through",
                      )}
                    >
                      {listing.title}
                    </Link>
                    <Badge
                      tone={
                        listing.status === "AVAILABLE"
                          ? "green"
                          : listing.status === "RESERVED"
                            ? "amber"
                            : listing.status === "REMOVED"
                              ? "red"
                              : "neutral"
                      }
                    >
                      {LISTING_STATUS_LABELS[listing.status]}
                    </Badge>
                    {listing._count.reports > 0 ? (
                      <Badge tone="red">
                        {listing._count.reports} report
                        {listing._count.reports === 1 ? "" : "s"}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted">
                    {listing.category.name} ·{" "}
                    {listing.listingType === "FREE"
                      ? "Free"
                      : `GH₵${listing.price?.toString() ?? "—"}`}{" "}
                    · {listing.seller.name} ({listing.seller.email}) ·{" "}
                    {relativeTime(listing.createdAt)}
                  </p>
                  {listing.seller.status !== "ACTIVE" ? (
                    <p className="mt-1 text-[11px] font-medium text-amber-700">
                      Seller account is {listing.seller.status.toLowerCase()}.
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/listings/${listing.id}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    View
                  </Link>
                  <Link
                    href={`/admin/users/${listing.seller.id}`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                  >
                    Seller
                  </Link>
                  {!listing.deletedAt ? (
                    <form action={adminRemoveListingAction}>
                      <input type="hidden" name="listingId" value={listing.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <ConfirmSubmitButton
                        size="sm"
                        message={`Remove “${listing.title}” from the marketplace and close its open reports?`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Remove
                      </ConfirmSubmitButton>
                    </form>
                  ) : (
                    <Badge tone="neutral">Removed</Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
