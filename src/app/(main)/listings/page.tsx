import type { Metadata } from "next";
import Link from "next/link";
import { PackageOpen, Search, X } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getCategoriesWithCounts,
  searchListings,
} from "@/lib/listings/queries";
import {
  hasActiveFilters,
  parseListingSearchParams,
} from "@/lib/listings/filters";
import { ListingFilters } from "@/components/listings/listing-filters";
import { ListingGrid } from "@/components/listings/listing-grid";
import { Pagination } from "@/components/listings/pagination";
import { SortSelect } from "@/components/listings/sort-select";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { CONDITION_LABELS, LISTING_TYPE_LABELS } from "@/lib/constants";
import { inputClassName } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Browse listings" };
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function removeParamHref(
  searchParams: SearchParams,
  keys: string[],
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (keys.includes(key) || value === undefined) continue;
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else params.set(key, value);
  }
  params.delete("page");
  const query = params.toString();
  return query ? `/listings?${query}` : "/listings";
}

export default async function ListingsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const filters = parseListingSearchParams(params);
  const user = await getCurrentUser();

  const [result, categories] = await Promise.all([
    searchListings(filters, user?.id),
    getCategoriesWithCounts(),
  ]);

  const active = hasActiveFilters(filters);
  const categoryName = categories.find((category) => category.slug === filters.category)?.name;

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Marketplace
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {filters.type === "FREE" ? "Free items" : "Browse listings"}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {filters.q ? (
              <>
                {result.total} {result.total === 1 ? "result" : "results"} for{" "}
                <span className="font-semibold text-ink">“{filters.q}”</span>
              </>
            ) : (
              <>
                {result.total} {result.total === 1 ? "item" : "items"} available
                {categoryName ? ` in ${categoryName}` : " across campus"}
              </>
            )}
          </p>
        </div>

        <Link
          href={user ? "/dashboard/favourites" : "/login?next=%2Fdashboard%2Ffavourites"}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Saved items
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-line bg-white p-3 shadow-sm sm:flex-row sm:items-center">
        <form action="/listings" method="get" role="search" className="flex flex-1 items-center gap-2">
          {filters.category ? <input type="hidden" name="category" value={filters.category} /> : null}
          {filters.type ? <input type="hidden" name="type" value={filters.type} /> : null}
          {filters.condition ? (
            <input type="hidden" name="condition" value={filters.condition} />
          ) : null}
          {filters.minPrice !== null ? (
            <input type="hidden" name="minPrice" value={filters.minPrice} />
          ) : null}
          {filters.maxPrice !== null ? (
            <input type="hidden" name="maxPrice" value={filters.maxPrice} />
          ) : null}
          {filters.sort !== "newest" ? (
            <input type="hidden" name="sort" value={filters.sort} />
          ) : null}
          <Search className="ml-1.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <label htmlFor="listings-search" className="sr-only">
            Search listings
          </label>
          <input
            id="listings-search"
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Search by item name or description…"
            className={cn(inputClassName, "h-10 border-0 bg-transparent focus:ring-0")}
          />
          <button type="submit" className={buttonVariants({ size: "sm", className: "shrink-0" })}>
            Search
          </button>
        </form>

        <div className="flex items-center justify-between gap-2 border-t border-line pt-3 sm:justify-end sm:border-0 sm:pt-0">
          <span className="text-xs text-muted sm:hidden">Sort</span>
          <SortSelect />
        </div>
      </div>

      {active ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {filters.q ? (
            <FilterChip
              label={`“${filters.q}”`}
              href={removeParamHref(params, ["q"])}
            />
          ) : null}
          {categoryName ? (
            <FilterChip
              label={categoryName}
              href={removeParamHref(params, ["category"])}
            />
          ) : null}
          {filters.type ? (
            <FilterChip
              label={LISTING_TYPE_LABELS[filters.type]}
              href={removeParamHref(params, ["type"])}
            />
          ) : null}
          {filters.condition ? (
            <FilterChip
              label={CONDITION_LABELS[filters.condition]}
              href={removeParamHref(params, ["condition"])}
            />
          ) : null}
          {filters.minPrice !== null || filters.maxPrice !== null ? (
            <FilterChip
              label={`GH₵${filters.minPrice ?? 0} – ${
                filters.maxPrice !== null ? `GH₵${filters.maxPrice}` : "any"
              }`}
              href={removeParamHref(params, ["minPrice", "maxPrice"])}
            />
          ) : null}
          <Link
            href="/listings"
            className="ml-1 text-xs font-semibold text-brand-700 underline-offset-2 hover:underline"
          >
            Clear all
          </Link>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ListingFilters
          categories={categories}
          filters={filters}
          activeCount={
            [
              filters.q,
              filters.category,
              filters.type,
              filters.condition,
              filters.minPrice !== null ? "price" : "",
              filters.maxPrice !== null ? "price" : "",
            ].filter(Boolean).length
          }
        />

        <div>
          {result.items.length > 0 ? (
            <>
              <div className="mb-3 flex items-center justify-between text-xs text-muted">
                <span>
                  Showing {(result.page - 1) * 12 + 1}–
                  {Math.min(result.page * 12, result.total)} of {result.total}
                </span>
                {result.totalPages > 1 ? (
                  <span>
                    Page {result.page} of {result.totalPages}
                  </span>
                ) : null}
              </div>
              <ListingGrid listings={result.items} returnTo={`/listings?${new URLSearchParams(
                Object.entries(params).flatMap(([key, value]) =>
                  value === undefined
                    ? []
                    : Array.isArray(value)
                      ? value.map((item) => [key, item] as [string, string])
                      : [[key, value] as [string, string]],
                ),
              ).toString()}`} />
              <Pagination
                page={result.page}
                totalPages={result.totalPages}
                searchParams={params}
              />
            </>
          ) : (
            <EmptyState
              icon={<PackageOpen className="h-5 w-5" />}
              title={active ? "No listings match those filters" : "No listings yet"}
              description={
                active
                  ? "Try removing a filter, widening your price range, or searching for a different term."
                  : "The marketplace is empty right now. Be the first to list something useful."
              }
              action={
                active ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
                      Clear filters
                    </Link>
                    <Link href={user ? "/listings/new" : "/register"} className={buttonVariants()}>
                      List an item
                    </Link>
                  </div>
                ) : (
                  <Link href={user ? "/listings/new" : "/register"} className={buttonVariants()}>
                    Create the first listing
                  </Link>
                )
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}

function FilterChip({ label, href }: { label: string; href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 py-1 pl-2.5 pr-2 text-[11px] font-semibold text-brand-800 transition hover:border-brand-300"
    >
      {label}
      <X className="h-3 w-3" aria-hidden="true" />
      <span className="sr-only">Remove filter</span>
    </Link>
  );
}
