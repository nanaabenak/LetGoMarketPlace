import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, Search } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getFavourites } from "@/lib/listings/queries";
import { ListingGrid } from "@/components/listings/listing-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Saved items" };

export default async function FavouritesPage() {
  const user = await requireUser("/dashboard/favourites");
  const favourites = await getFavourites(user.id);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Buyer dashboard
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Saved items
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {favourites.length === 0
              ? "Items you save will appear here."
              : `${favourites.length} ${favourites.length === 1 ? "item" : "items"} saved to your account.`}
          </p>
        </div>
        <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
          <Search className="h-4 w-4" aria-hidden="true" />
          Browse more items
        </Link>
      </div>

      <div className="mt-6">
        <ListingGrid
          listings={favourites}
          returnTo="/dashboard/favourites"
          emptyState={
            <EmptyState
              icon={<Bookmark className="h-5 w-5" />}
              title="Nothing saved yet"
              description="Tap the heart icon on any listing to save it. Your favourites are stored in your account, so they're here whenever you return."
              action={
                <Link href="/listings" className={buttonVariants()}>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Find something useful
                </Link>
              }
            />
          }
        />
      </div>

      <p className="mt-8 text-xs text-muted">
        Tip: sold items stay saved so you can find the seller again, but contact is
        disabled once an item is marked sold.
      </p>
    </div>
  );
}
