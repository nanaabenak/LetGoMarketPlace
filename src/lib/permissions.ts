import type { Role } from "@/generated/prisma/enums";

type ListingOwner = { sellerId: string };
type Viewer = { id: string; role: Role } | null | undefined;

export function canManageListing(
  viewer: Viewer,
  listing: ListingOwner,
): boolean {
  if (!viewer) return false;
  return viewer.role === "ADMIN" || viewer.id === listing.sellerId;
}

export function isOwner(viewer: Viewer, listing: ListingOwner): boolean {
  return Boolean(viewer && viewer.id === listing.sellerId);
}

export function canContactSeller(listing: {
  status: string;
  seller: { status: string; whatsappContactEnabled: boolean; whatsappNumber: string | null };
}): boolean {
  if (!["AVAILABLE", "RESERVED"].includes(listing.status)) return false;
  return (
    listing.seller.status === "ACTIVE" &&
    listing.seller.whatsappContactEnabled &&
    Boolean(listing.seller.whatsappNumber)
  );
}

export function isListingPubliclyVisible(listing: {
  status: string;
  deletedAt: Date | null;
  seller: { status: string };
}): boolean {
  return (
    listing.deletedAt === null &&
    ["AVAILABLE", "RESERVED"].includes(listing.status) &&
    listing.seller.status === "ACTIVE"
  );
}
