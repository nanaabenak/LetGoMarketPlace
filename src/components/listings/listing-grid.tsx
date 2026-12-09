import { ListingCard } from "./listing-card";
import type { PublicListingCard } from "@/lib/listings/queries";
import { cn } from "@/lib/utils";

export function ListingGrid({
  listings,
  returnTo = "/listings",
  className,
  emptyState,
  showFavourite = true,
}: {
  listings: PublicListingCard[];
  returnTo?: string;
  className?: string;
  emptyState?: React.ReactNode;
  showFavourite?: boolean;
}) {
  if (listings.length === 0 && emptyState) return <>{emptyState}</>;

  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4",
        className,
      )}
    >
      {listings.map((listing) => (
        <ListingCard
          key={listing.id}
          listing={listing}
          returnTo={returnTo}
          showFavourite={showFavourite}
        />
      ))}
    </div>
  );
}
