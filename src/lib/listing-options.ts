import type { ItemCondition, ListingType } from "@/generated/prisma/enums";

export const listingTypes: { value: ListingType; label: string }[] = [
  { value: "SALE", label: "For sale" },
  { value: "FREE", label: "Free" },
];

export const conditions: { value: ItemCondition; label: string }[] = [
  { value: "NEW", label: "New" },
  { value: "LIKE_NEW", label: "Like new" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
];
