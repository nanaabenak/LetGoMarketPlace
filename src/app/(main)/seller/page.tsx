import type { Metadata } from "next";
import Link from "next/link";
import {
  Eye,
  Heart,
  Package,
  Plus,
  Tag,
  TrendingUp,
} from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  getSellerListings,
  getSellerSummary,
} from "@/lib/listings/queries";
import { relativeTime, formatPrice } from "@/lib/utils";
import { LISTING_STATUS_LABELS } from "@/lib/constants";
import { deleteListingAction, updateListingStatusAction } from "@/actions/listings";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { CategoryIcon } from "@/components/category-icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Seller dashboard" };
export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const FILTERS = [
  { value: "all", label: "All" },
  { value: "AVAILABLE", label: "Available" },
  { value: "RESERVED", label: "Reserved" },
  { value: "SOLD", label: "Sold" },
] as const;

export default async function SellerPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const user = await requireUser("/seller");
  const [listings, summary] = await Promise.all([
    getSellerListings(user.id),
    getSellerSummary(user.id),
  ]);

  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const activeFilter = FILTERS.some((item) => item.value === rawStatus)
    ? (rawStatus as (typeof FILTERS)[number]["value"])
    : "all";

  const visible = listings.filter((listing) => {
    if (listing.status === "REMOVED") return false;
    if (activeFilter === "all") return true;
    return listing.status === activeFilter;
  });

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Seller dashboard
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Your listings
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Keep availability up to date so buyers know what is still on offer.
          </p>
        </div>
        <Link href="/listings/new" className={buttonVariants()}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New listing
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active"
          value={summary.available + summary.reserved}
          icon={<Package className="h-5 w-5" />}
          hint={`${summary.available} available · ${summary.reserved} reserved`}
        />
        <StatCard
          label="Sold"
          value={summary.sold}
          icon={<Tag className="h-5 w-5" />}
          hint="Marked as sold"
        />
        <StatCard
          label="Total views"
          value={summary.views}
          icon={<Eye className="h-5 w-5" />}
          hint="Across all your listings"
        />
        <StatCard
          label="Saved by buyers"
          value={summary.favourites}
          icon={<Heart className="h-5 w-5" />}
          hint="Favourites on your items"
        />
      </div>

      <div className="mt-8">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3">
          {FILTERS.map((filter) => {
            const count =
              filter.value === "all"
                ? listings.filter((listing) => listing.status !== "REMOVED").length
                : listings.filter((listing) => listing.status === filter.value).length;
            return (
              <Link
                key={filter.value}
                href={
                  filter.value === "all"
                    ? "/seller"
                    : `/seller?status=${filter.value}`
                }
                aria-current={activeFilter === filter.value ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[13px] font-semibold transition",
                  activeFilter === filter.value
                    ? "bg-brand-600 text-white"
                    : "text-muted hover:bg-ink/5 hover:text-ink",
                )}
              >
                {filter.label}
                <span
                  className={cn(
                    "ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]",
                    activeFilter === filter.value
                      ? "bg-white/20"
                      : "bg-paper text-muted",
                  )}
                >
                  {count}
                </span>
              </Link>
            );
          })}

          <span className="ml-auto hidden items-center gap-1 text-xs text-muted sm:flex">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            {summary.total} total listing{summary.total === 1 ? "" : "s"}
          </span>
        </div>

        {visible.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title={
                activeFilter === "all"
                  ? "You haven't listed anything yet"
                  : `No ${LISTING_STATUS_LABELS[activeFilter].toLowerCase()} listings`
              }
              description={
                activeFilter === "all"
                  ? "Turn things you no longer use into cash — or pass them on for free to someone who needs them."
                  : "Try another filter or create a new listing."
              }
              action={
                <Link href="/listings/new" className={buttonVariants()}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create a listing
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {visible.map((listing) => (
              <article
                key={listing.id}
                className="rounded-xl border border-line bg-white p-3 shadow-sm sm:p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href={`/listings/${listing.id}`}
                    className="h-20 w-full shrink-0 overflow-hidden rounded-lg bg-brand-50 sm:h-20 sm:w-24"
                  >
                    {listing.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={listing.imageUrl}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-brand-300">
                        <CategoryIcon name={listing.category.icon} className="h-7 w-7" />
                      </span>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/listings/${listing.id}`}
                        className="truncate text-[15px] font-semibold text-ink hover:text-brand-700"
                      >
                        {listing.title}
                      </Link>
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
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {listing.listingType === "FREE" ? (
                        <span className="font-semibold text-accent-strong">Free</span>
                      ) : (
                        <span className="font-semibold text-ink">
                          {formatPrice(listing.price)}
                        </span>
                      )}{" "}
                      · {listing.category.name} · listed {relativeTime(listing.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {listing.status !== "SOLD" ? (
                      <StatusButton
                        listingId={listing.id}
                        status="SOLD"
                        label="Mark sold"
                      />
                    ) : (
                      <StatusButton
                        listingId={listing.id}
                        status="AVAILABLE"
                        label="Relist"
                      />
                    )}
                    {listing.status === "AVAILABLE" ? (
                      <StatusButton
                        listingId={listing.id}
                        status="RESERVED"
                        label="Reserve"
                      />
                    ) : null}
                    {listing.status === "RESERVED" ? (
                      <StatusButton
                        listingId={listing.id}
                        status="AVAILABLE"
                        label="Unreserve"
                      />
                    ) : null}
                    <Link
                      href={`/listings/${listing.id}/edit`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      Edit
                    </Link>
                    <form action={deleteListingAction}>
                      <input type="hidden" name="listingId" value={listing.id} />
                      <input type="hidden" name="returnTo" value="/seller" />
                      <ConfirmSubmitButton
                        size="sm"
                        message={`Delete “${listing.title}”? It will be removed from the marketplace.`}
                      >
                        Delete
                      </ConfirmSubmitButton>
                    </form>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 rounded-xl border border-brand-100 bg-brand-50/60 p-4 text-xs leading-relaxed text-brand-900">
        <p className="font-semibold">A quick reminder</p>
        <p className="mt-1">
          Mark items as reserved when you agree with a buyer, and as sold once they
          are gone. Accurate listings keep the exchange useful for everyone.
        </p>
      </div>
    </div>
  );
}

function StatusButton({
  listingId,
  status,
  label,
}: {
  listingId: string;
  status: "AVAILABLE" | "RESERVED" | "SOLD";
  label: string;
}) {
  return (
    <form action={updateListingStatusAction}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="returnTo" value="/seller" />
      <button
        type="submit"
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        {label}
      </button>
    </form>
  );
}
