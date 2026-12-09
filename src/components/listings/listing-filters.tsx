import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { selectClassName, inputClassName } from "@/components/ui/form";
import {
  CONDITION_LABELS,
  SORT_OPTIONS,
} from "@/lib/constants";
import { conditions, listingTypes } from "@/lib/listing-options";
import type { ListingSearchFilters } from "@/lib/listings/filters";
import { cn } from "@/lib/utils";

type Category = {
  id: string;
  name: string;
  slug: string;
  count: number;
};

function FilterFields({
  categories,
  filters,
  prefix,
  activeCount,
}: {
  categories: Category[];
  filters: ListingSearchFilters;
  prefix: string;
  activeCount: number;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filters
          {activeCount > 0 ? (
            <Badge tone="brand" className="ml-1">
              {activeCount}
            </Badge>
          ) : null}
        </h2>
        {activeCount > 0 ? (
          <Link
            href="/listings"
            className="text-xs font-semibold text-brand-700 underline-offset-2 hover:underline"
          >
            Clear all
          </Link>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${prefix}-q`} className="text-[13px] font-semibold text-ink">
          Keyword
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id={`${prefix}-q`}
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Textbook, phone, fan…"
            className={cn(inputClassName, "h-10 pl-9")}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${prefix}-category`} className="text-[13px] font-semibold text-ink">
          Category
        </label>
        <select
          id={`${prefix}-category`}
          name="category"
          defaultValue={filters.category}
          className={selectClassName}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.slug}>
              {category.name}
              {category.count > 0 ? ` (${category.count})` : ""}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor={`${prefix}-type`} className="text-[13px] font-semibold text-ink">
            Listing type
          </label>
          <select
            id={`${prefix}-type`}
            name="type"
            defaultValue={filters.type}
            className={selectClassName}
          >
            <option value="">Any</option>
            {listingTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${prefix}-condition`} className="text-[13px] font-semibold text-ink">
            Condition
          </label>
          <select
            id={`${prefix}-condition`}
            name="condition"
            defaultValue={filters.condition}
            className={selectClassName}
          >
            <option value="">Any</option>
            {conditions.map((option) => (
              <option key={option.value} value={option.value}>
                {CONDITION_LABELS[option.value]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-[13px] font-semibold text-ink">Price range (GH₵)</legend>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${prefix}-minPrice`} className="sr-only">
              Minimum price
            </label>
            <input
              id={`${prefix}-minPrice`}
              type="number"
              name="minPrice"
              min="0"
              max="1000000"
              step="0.01"
              inputMode="decimal"
              placeholder="Min"
              defaultValue={filters.minPrice ?? ""}
              className={cn(inputClassName, "h-10")}
            />
          </div>
          <div>
            <label htmlFor={`${prefix}-maxPrice`} className="sr-only">
              Maximum price
            </label>
            <input
              id={`${prefix}-maxPrice`}
              type="number"
              name="maxPrice"
              min="0"
              max="1000000"
              step="0.01"
              inputMode="decimal"
              placeholder="Max"
              defaultValue={filters.maxPrice ?? ""}
              className={cn(inputClassName, "h-10")}
            />
          </div>
        </div>
        <p className="text-[11px] text-muted">Price filters show items for sale only.</p>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor={`${prefix}-sort`} className="text-[13px] font-semibold text-ink">
          Sort by
        </label>
        <select
          id={`${prefix}-sort`}
          name="sort"
          defaultValue={filters.sort}
          className={selectClassName}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <button type="submit" className={buttonVariants({ className: "w-full" })}>
        Show results
      </button>
    </div>
  );
}

export function ListingFilters({
  categories,
  filters,
  activeCount,
}: {
  categories: Category[];
  filters: ListingSearchFilters;
  activeCount: number;
}) {
  return (
    <>
      <details
        className="group rounded-xl border border-line bg-white shadow-sm lg:hidden"
        open={activeCount > 0}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Filter listings
            {activeCount > 0 ? (
              <Badge tone="brand">{activeCount} active</Badge>
            ) : null}
          </span>
          <span className="text-xs font-medium text-muted group-open:hidden">Show</span>
          <span className="hidden text-xs font-medium text-muted group-open:inline">Hide</span>
        </summary>
        <form action="/listings" method="get" className="border-t border-line p-4">
          <FilterFields
            categories={categories}
            filters={filters}
            prefix="mobile"
            activeCount={activeCount}
          />
        </form>
      </details>

      <aside className="hidden lg:block">
        <form
          action="/listings"
          method="get"
          className="sticky top-24 rounded-xl border border-line bg-white p-5 shadow-sm"
        >
          <FilterFields
            categories={categories}
            filters={filters}
            prefix="desktop"
            activeCount={activeCount}
          />
        </form>
      </aside>
    </>
  );
}
