import { describe, expect, it } from "vitest";
import {
  filtersToSearchParams,
  hasActiveFilters,
  parseListingSearchParams,
} from "@/lib/listings/filters";

describe("parseListingSearchParams", () => {
  it("applies safe defaults", () => {
    const filters = parseListingSearchParams({});
    expect(filters).toMatchObject({
      q: "",
      category: "",
      type: "",
      condition: "",
      minPrice: null,
      maxPrice: null,
      sort: "newest",
      page: 1,
    });
    expect(hasActiveFilters(filters)).toBe(false);
  });

  it("normalises types and conditions", () => {
    const filters = parseListingSearchParams({
      type: "free",
      condition: "like_new",
    });
    expect(filters.type).toBe("FREE");
    expect(filters.condition).toBe("LIKE_NEW");
  });

  it("ignores unknown filter values", () => {
    const filters = parseListingSearchParams({
      type: "AUCTION",
      condition: "BROKEN",
      sort: "random",
      category: "not a category!",
      page: "-4",
    });
    expect(filters.type).toBe("");
    expect(filters.condition).toBe("");
    expect(filters.sort).toBe("newest");
    expect(filters.category).toBe("");
    expect(filters.page).toBe(1);
  });

  it("swaps reversed price ranges and parses money", () => {
    const filters = parseListingSearchParams({
      minPrice: "500",
      maxPrice: "20.50",
    });
    expect(filters.minPrice).toBe(20.5);
    expect(filters.maxPrice).toBe(500);
  });

  it("trims and limits the search query", () => {
    const filters = parseListingSearchParams({ q: `  ${"a".repeat(200)}  ` });
    expect(filters.q.length).toBe(100);
  });

  it("caps pagination at 10,000", () => {
    expect(parseListingSearchParams({ page: "999999" }).page).toBe(10_000);
  });
});

describe("filtersToSearchParams", () => {
  it("omits defaults to keep URLs clean", () => {
    const params = filtersToSearchParams({
      q: "",
      type: "",
      sort: "newest",
      page: 1,
    });
    expect(params.toString()).toBe("");
  });

  it("round-trips a populated filter set", () => {
    const params = filtersToSearchParams({
      q: "calculator",
      category: "electronics",
      type: "SALE",
      condition: "GOOD",
      minPrice: 10,
      maxPrice: 100,
      sort: "price-asc",
      page: 3,
    });
    const parsed = parseListingSearchParams(
      Object.fromEntries(params.entries()),
    );
    expect(parsed).toMatchObject({
      q: "calculator",
      category: "electronics",
      type: "SALE",
      condition: "GOOD",
      minPrice: 10,
      maxPrice: 100,
      sort: "price-asc",
      page: 3,
    });
  });

  it("detects active filters", () => {
    expect(hasActiveFilters(parseListingSearchParams({ q: "desk" }))).toBe(true);
    expect(
      hasActiveFilters(parseListingSearchParams({ minPrice: "0" })),
    ).toBe(true);
  });
});
