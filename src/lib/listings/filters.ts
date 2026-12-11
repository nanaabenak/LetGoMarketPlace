import { LISTING_TYPES, CONDITIONS, SORT_OPTIONS } from "@/lib/constants";
import type { SortOption } from "@/lib/constants";
import type { ItemCondition, ListingType } from "@/generated/prisma/enums";

export type ListingSearchFilters = {
  q: string;
  category: string;
  type: ListingType | "";
  condition: ItemCondition | "";
  minPrice: number | null;
  maxPrice: number | null;
  sort: SortOption;
  page: number;
};

type SearchParamValue = string | string[] | undefined;

function first(value: SearchParamValue): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function parseMoney(value: string): number | null {
  if (!value) return null;
  const num = Number.parseFloat(value);
  if (!Number.isFinite(num) || num < 0 || num > 1_000_000) return null;
  return Math.round(num * 100) / 100;
}

export function parseListingSearchParams(
  params: Record<string, SearchParamValue>,
): ListingSearchFilters {
  const type = first(params.type).toUpperCase();
  const condition = first(params.condition).toUpperCase();
  const sort = first(params.sort);

  let minPrice = parseMoney(first(params.minPrice));
  let maxPrice = parseMoney(first(params.maxPrice));
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  const category = first(params.category).trim().toLowerCase();
  const pageNumber = Number.parseInt(first(params.page) || "1", 10);

  return {
    q: first(params.q).trim().slice(0, 100),
    category: /^[a-z0-9-]{1,80}$/.test(category) ? category : "",
    type: (LISTING_TYPES as readonly string[]).includes(type)
      ? (type as ListingType)
      : "",
    condition: (CONDITIONS as readonly string[]).includes(condition)
      ? (condition as ItemCondition)
      : "",
    minPrice,
    maxPrice,
    sort: (SORT_OPTIONS.some((option) => option.value === sort)
      ? sort
      : "newest") as SortOption,
    page:
      Number.isFinite(pageNumber) && pageNumber > 0
        ? Math.min(pageNumber, 10_000)
        : 1,
  };
}

export function hasActiveFilters(filters: ListingSearchFilters): boolean {
  return Boolean(
    filters.q ||
      filters.category ||
      filters.type ||
      filters.condition ||
      filters.minPrice !== null ||
      filters.maxPrice !== null,
  );
}

export function filtersToSearchParams(
  filters: Partial<ListingSearchFilters>,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.type) params.set("type", filters.type);
  if (filters.condition) params.set("condition", filters.condition);
  if (filters.minPrice !== null && filters.minPrice !== undefined)
    params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== null && filters.maxPrice !== undefined)
    params.set("maxPrice", String(filters.maxPrice));
  if (filters.sort && filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  return params;
}
