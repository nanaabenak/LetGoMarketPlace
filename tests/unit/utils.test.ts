import { describe, expect, it } from "vitest";
import {
  formatPrice,
  initials,
  parsePage,
  relativeTime,
  truncate,
} from "@/lib/utils";

describe("formatPrice", () => {
  it("renders free items without a price", () => {
    expect(formatPrice(null)).toBe("Free");
    expect(formatPrice(undefined)).toBe("Free");
  });

  it("formats numbers and decimal strings", () => {
    expect(formatPrice(120)).toContain("120.00");
    expect(formatPrice("85.5")).toContain("85.50");
    expect(formatPrice({ toString: () => "9.99" })).toContain("9.99");
  });

  it("falls back for invalid values", () => {
    expect(formatPrice("not money")).toBe("—");
  });
});

describe("relativeTime", () => {
  const now = new Date("2026-12-09T12:00:00Z");

  it("describes recent moments", () => {
    expect(relativeTime(now, now)).toBe("Just now");
    expect(relativeTime(new Date("2026-12-09T11:55:00Z"), now)).toBe(
      "5 min ago",
    );
    expect(relativeTime(new Date("2026-12-09T10:00:00Z"), now)).toBe(
      "2 hours ago",
    );
    expect(relativeTime(new Date("2026-12-08T12:00:00Z"), now)).toBe(
      "1 day ago",
    );
  });

  it("falls back to a date after a week", () => {
    expect(relativeTime(new Date("2026-11-01T12:00:00Z"), now)).toContain("2026");
  });
});

describe("initials", () => {
  it("takes at most two initials", () => {
    expect(initials("Ama Mensah")).toBe("AM");
    expect(initials("  kofi   boateng  ")).toBe("KB");
    expect(initials("Akosua")).toBe("A");
  });
});

describe("truncate", () => {
  it("leaves short text untouched", () => {
    expect(truncate("hello", 10)).toBe("hello");
  });

  it("shortens long text with an ellipsis", () => {
    const result = truncate("a".repeat(50), 10);
    expect(result.length).toBe(10);
    expect(result.endsWith("…")).toBe(true);
  });
});

describe("parsePage", () => {
  it("sanitises page numbers", () => {
    expect(parsePage("3")).toBe(3);
    expect(parsePage(["4"])).toBe(4);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("9999999")).toBe(10_000);
  });
});
