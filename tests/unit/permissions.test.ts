import { describe, expect, it } from "vitest";
import {
  canContactSeller,
  canManageListing,
  isListingPubliclyVisible,
  isOwner,
} from "@/lib/permissions";

const seller = { id: "user_seller", role: "USER" as const };
const other = { id: "user_other", role: "USER" as const };
const admin = { id: "user_admin", role: "ADMIN" as const };
const listing = { sellerId: seller.id };

const contactable = {
  status: "AVAILABLE",
  seller: {
    status: "ACTIVE",
    whatsappContactEnabled: true,
    whatsappNumber: "+233244123456",
  },
};

describe("canManageListing", () => {
  it("allows the owner and administrators", () => {
    expect(canManageListing(seller, listing)).toBe(true);
    expect(canManageListing(admin, listing)).toBe(true);
  });

  it("denies other users and anonymous visitors", () => {
    expect(canManageListing(other, listing)).toBe(false);
    expect(canManageListing(null, listing)).toBe(false);
    expect(canManageListing(undefined, listing)).toBe(false);
  });
});

describe("isOwner", () => {
  it("is true only for the seller", () => {
    expect(isOwner(seller, listing)).toBe(true);
    expect(isOwner(admin, listing)).toBe(false);
    expect(isOwner(null, listing)).toBe(false);
  });
});

describe("canContactSeller", () => {
  it("allows contact for available and reserved listings", () => {
    expect(canContactSeller(contactable)).toBe(true);
    expect(canContactSeller({ ...contactable, status: "RESERVED" })).toBe(true);
  });

  it("blocks sold, removed and unavailable sellers", () => {
    expect(canContactSeller({ ...contactable, status: "SOLD" })).toBe(false);
    expect(canContactSeller({ ...contactable, status: "REMOVED" })).toBe(false);
    expect(
      canContactSeller({
        ...contactable,
        seller: { ...contactable.seller, status: "SUSPENDED" },
      }),
    ).toBe(false);
    expect(
      canContactSeller({
        ...contactable,
        seller: { ...contactable.seller, whatsappContactEnabled: false },
      }),
    ).toBe(false);
    expect(
      canContactSeller({
        ...contactable,
        seller: { ...contactable.seller, whatsappNumber: null },
      }),
    ).toBe(false);
  });
});

describe("isListingPubliclyVisible", () => {
  const visible = {
    status: "AVAILABLE",
    deletedAt: null,
    seller: { status: "ACTIVE" },
  };

  it("shows active seller listings that are not deleted", () => {
    expect(isListingPubliclyVisible(visible)).toBe(true);
    expect(isListingPubliclyVisible({ ...visible, status: "RESERVED" })).toBe(true);
  });

  it("hides sold, removed, deleted and suspended-seller listings", () => {
    expect(isListingPubliclyVisible({ ...visible, status: "SOLD" })).toBe(false);
    expect(isListingPubliclyVisible({ ...visible, status: "REMOVED" })).toBe(
      false,
    );
    expect(
      isListingPubliclyVisible({ ...visible, deletedAt: new Date() }),
    ).toBe(false);
    expect(
      isListingPubliclyVisible({
        ...visible,
        seller: { status: "SUSPENDED" },
      }),
    ).toBe(false);
  });
});
