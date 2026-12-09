import Link from "next/link";
import { MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/category-icon";
import { FavouriteButton } from "@/components/listings/favourite-button";
import type { PublicListingCard } from "@/lib/listings/queries";
import { formatPrice, relativeTime } from "@/lib/utils";
import { CONDITION_LABELS, LISTING_STATUS_LABELS } from "@/lib/constants";

export function ListingCard({
  listing,
  returnTo = "/listings",
  showFavourite = true,
}: {
  listing: PublicListingCard;
  returnTo?: string;
  showFavourite?: boolean;
}) {
  const isFree = listing.listingType === "FREE";
  const unavailable = listing.status === "SOLD";

  return (
    <article className="group relative overflow-hidden rounded-xl border border-line bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md">
      <Link
        href={`/listings/${listing.id}`}
        className="block focus-visible:outline-none"
        aria-label={`${listing.title} — ${isFree ? "Free" : formatPrice(listing.price)}`}
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-brand-50">
          {listing.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={listing.imageUrl}
              alt={listing.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-brand-300">
              <CategoryIcon name={listing.category.icon} className="h-12 w-12" />
            </div>
          )}

          <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
            {isFree ? (
              <Badge tone="amber" className="shadow-sm">
                Free
              </Badge>
            ) : null}
            {listing.status === "RESERVED" ? (
              <Badge tone="outline" className="shadow-sm">
                Reserved
              </Badge>
            ) : null}
            {unavailable ? (
              <Badge tone="dark" className="shadow-sm">
                Sold
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="space-y-2.5 p-3.5 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-brand-600">
                {listing.category.name}
              </p>
              <h3 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
                {listing.title}
              </h3>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              {isFree ? (
                <p className="font-display text-xl font-extrabold text-accent-strong">
                  FREE
                </p>
              ) : (
                <p className="font-display text-lg font-bold text-ink">
                  {formatPrice(listing.price)}
                </p>
              )}
              <p className="mt-0.5 text-[11px] text-muted">
                {CONDITION_LABELS[listing.condition]}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-2.5 text-[11px] text-muted">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{listing.collectionLocation}</span>
            </span>
            <time dateTime={listing.createdAt} className="shrink-0">
              {relativeTime(listing.createdAt)}
            </time>
          </div>
        </div>
      </Link>

      {showFavourite ? (
        <div className="absolute right-2.5 top-2.5 z-10">
          <FavouriteButton
            listingId={listing.id}
            initialFavourite={listing.isFavourite}
            returnTo={returnTo}
          />
        </div>
      ) : null}

      <span className="sr-only">
        Status: {LISTING_STATUS_LABELS[listing.status]}
      </span>
    </article>
  );
}
