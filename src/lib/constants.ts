export const LISTING_TYPE_LABELS = {
  SALE: "For sale",
  FREE: "Free",
} as const;

export const CONDITION_LABELS = {
  NEW: "New",
  LIKE_NEW: "Like new",
  GOOD: "Good",
  FAIR: "Fair",
} as const;

export const CONDITION_DESCRIPTIONS = {
  NEW: "Unused, still in original packaging where possible.",
  LIKE_NEW: "Used once or twice with no visible wear.",
  GOOD: "Used but well looked after with minor signs of wear.",
  FAIR: "Visible wear but fully usable.",
} as const;

export const LISTING_STATUS_LABELS = {
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  SOLD: "Sold",
  REMOVED: "Removed",
} as const;

export const REPORT_REASON_LABELS = {
  MISLEADING: "Misleading information",
  INAPPROPRIATE: "Inappropriate content",
  SUSPICIOUS: "Suspicious or fraudulent activity",
  PROHIBITED: "Prohibited item",
  OTHER: "Other concern",
} as const;

export const REPORT_STATUS_LABELS = {
  OPEN: "Open",
  REVIEWED: "Reviewed",
  DISMISSED: "Dismissed",
  ACTIONED: "Actioned",
} as const;

export const ACCOUNT_STATUS_LABELS = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  DEACTIVATED: "Deactivated",
} as const;

export const ROLE_LABELS = {
  USER: "Student",
  ADMIN: "Administrator",
} as const;

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

export const LISTING_TYPES = ["SALE", "FREE"] as const;

export const CONDITIONS = ["NEW", "LIKE_NEW", "GOOD", "FAIR"] as const;

export const REPORT_REASONS = [
  "MISLEADING",
  "INAPPROPRIATE",
  "SUSPICIOUS",
  "PROHIBITED",
  "OTHER",
] as const;
