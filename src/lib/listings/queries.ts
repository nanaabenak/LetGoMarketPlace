import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import type { ListingStatus, ListingType, ItemCondition } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { appConfig } from "@/config/app";
import type { SortOption } from "@/lib/constants";
import type { ListingSearchFilters } from "@/lib/listings/filters";
import { imageUrl } from "@/lib/storage";

export type PublicListingCard = {
  id: string;
  title: string;
  price: string | null;
  listingType: ListingType;
  condition: ItemCondition;
  status: ListingStatus;
  collectionLocation: string;
  category: { name: string; slug: string; icon: string | null };
  seller: { id: string; name: string };
  imageUrl: string | null;
  createdAt: string;
  isFavourite: boolean;
};

const cardSelect = {
  id: true,
  title: true,
  price: true,
  listingType: true,
  condition: true,
  status: true,
  collectionLocation: true,
  sellerId: true,
  createdAt: true,
  category: { select: { name: true, slug: true, icon: true } },
  seller: { select: { id: true, name: true } },
  images: {
    select: { storageKey: true, imageUrl: true },
    orderBy: { displayOrder: "asc" },
    take: 1,
  },
} satisfies Prisma.ListingSelect;

type CardRow = Prisma.ListingGetPayload<{ select: typeof cardSelect }>;

async function toCard(
  row: CardRow,
  favouriteIds: Set<string>,
): Promise<PublicListingCard> {
  const image = row.images[0];
  return {
    id: row.id,
    title: row.title,
    price: row.price ? row.price.toString() : null,
    listingType: row.listingType,
    condition: row.condition,
    status: row.status,
    collectionLocation: row.collectionLocation,
    category: row.category,
    seller: { id: row.seller.id, name: row.seller.name },
    imageUrl: image
      ? await imageUrl(image.storageKey, image.imageUrl)
      : null,
    createdAt: row.createdAt.toISOString(),
    isFavourite: favouriteIds.has(row.id),
  };
}

export function buildListingWhere(
  filters: ListingSearchFilters,
): Prisma.ListingWhereInput {
  const where: Prisma.ListingWhereInput = {
    deletedAt: null,
    status: { in: ["AVAILABLE", "RESERVED"] },
    seller: { status: "ACTIVE" },
  };

  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q, mode: "insensitive" } },
      { description: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  if (filters.category) {
    where.category = { slug: filters.category, active: true };
  }
  if (filters.type) {
    where.listingType = filters.type;
  }
  if (filters.condition) {
    where.condition = filters.condition;
  }
  if (filters.minPrice !== null || filters.maxPrice !== null) {
    where.listingType = "SALE";
    where.price = {
      ...(filters.minPrice !== null ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== null ? { lte: filters.maxPrice } : {}),
    };
  }

  return where;
}

function orderByFor(sort: SortOption): Prisma.ListingOrderByWithRelationInput[] {
  switch (sort) {
    case "oldest":
      return [{ createdAt: "asc" }];
    case "price-asc":
      return [
        { price: { sort: "asc", nulls: "last" } },
        { createdAt: "desc" },
      ];
    case "price-desc":
      return [
        { price: { sort: "desc", nulls: "last" } },
        { createdAt: "desc" },
      ];
    case "newest":
    default:
      return [{ createdAt: "desc" }];
  }
}

async function favouriteSet(userId?: string | null): Promise<Set<string>> {
  if (!userId) return new Set();
  const rows = await prisma.favourite.findMany({
    where: { userId },
    select: { listingId: true },
  });
  return new Set(rows.map((row) => row.listingId));
}

export async function searchListings(
  filters: ListingSearchFilters,
  viewerId?: string | null,
): Promise<{
  items: PublicListingCard[];
  total: number;
  totalPages: number;
  page: number;
}> {
  const where = buildListingWhere(filters);
  const pageSize = appConfig.listingPageSize;
  const total = await prisma.listing.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(filters.page, totalPages);

  const rows = await prisma.listing.findMany({
    where,
    select: cardSelect,
    orderBy: orderByFor(filters.sort),
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  const favourites = await favouriteSet(viewerId);
  return {
    items: await Promise.all(rows.map((row) => toCard(row, favourites))),
    total,
    totalPages,
    page,
  };
}

export async function getRecentListings(
  take = 8,
  viewerId?: string | null,
): Promise<PublicListingCard[]> {
  const rows = await prisma.listing.findMany({
    where: {
      deletedAt: null,
      status: { in: ["AVAILABLE", "RESERVED"] },
      seller: { status: "ACTIVE" },
    },
    select: cardSelect,
    orderBy: { createdAt: "desc" },
    take,
  });
  const favourites = await favouriteSet(viewerId);
  return Promise.all(rows.map((row) => toCard(row, favourites)));
}

export async function getFreeListings(
  take = 3,
  viewerId?: string | null,
): Promise<PublicListingCard[]> {
  const rows = await prisma.listing.findMany({
    where: {
      deletedAt: null,
      status: "AVAILABLE",
      listingType: "FREE",
      seller: { status: "ACTIVE" },
    },
    select: cardSelect,
    orderBy: { createdAt: "desc" },
    take,
  });
  const favourites = await favouriteSet(viewerId);
  return Promise.all(rows.map((row) => toCard(row, favourites)));
}

export async function getCategoriesWithCounts(): Promise<
  { id: string; name: string; slug: string; description: string | null; icon: string | null; count: number }[]
> {
  const [categories, counts] = await Promise.all([
    prisma.category.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.listing.groupBy({
      by: ["categoryId"],
      where: {
        deletedAt: null,
        status: { in: ["AVAILABLE", "RESERVED"] },
        seller: { status: "ACTIVE" },
      },
      _count: { _all: true },
    }),
  ]);
  const countMap = new Map(counts.map((row) => [row.categoryId, row._count._all]));
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    icon: category.icon,
    count: countMap.get(category.id) ?? 0,
  }));
}

export async function getMarketplaceStats(): Promise<{
  activeListings: number;
  freeListings: number;
  categories: number;
  students: number;
}> {
  const [activeListings, freeListings, categories, students] = await Promise.all([
    prisma.listing.count({
      where: {
        deletedAt: null,
        status: "AVAILABLE",
        seller: { status: "ACTIVE" },
      },
    }),
    prisma.listing.count({
      where: {
        deletedAt: null,
        status: "AVAILABLE",
        listingType: "FREE",
        seller: { status: "ACTIVE" },
      },
    }),
    prisma.category.count({ where: { active: true } }),
    prisma.user.count({ where: { status: "ACTIVE" } }),
  ]);
  return { activeListings, freeListings, categories, students };
}

const detailSelect = {
  id: true,
  title: true,
  description: true,
  listingType: true,
  price: true,
  condition: true,
  status: true,
  collectionLocation: true,
  viewCount: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  sellerId: true,
  category: { select: { id: true, name: true, slug: true, icon: true } },
  seller: {
    select: {
      id: true,
      name: true,
      institution: true,
      profileImageUrl: true,
      createdAt: true,
      status: true,
      role: true,
      emailVerifiedAt: true,
      whatsappContactEnabled: true,
      // whatsappNumber is deliberately NOT selected here.
    },
  },
  images: {
    select: { id: true, storageKey: true, imageUrl: true, displayOrder: true },
    orderBy: { displayOrder: "asc" },
  },
} satisfies Prisma.ListingSelect;

export type ListingDetail = {
  id: string;
  title: string;
  description: string;
  listingType: ListingType;
  price: string | null;
  condition: ItemCondition;
  status: ListingStatus;
  collectionLocation: string;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  sellerId: string;
  category: { id: string; name: string; slug: string; icon: string | null };
  seller: {
    id: string;
    name: string;
    institution: string | null;
    profileImageUrl: string | null;
    createdAt: string;
    status: string;
    role: string;
    emailVerifiedAt: string | null;
    whatsappContactEnabled: boolean;
  };
  images: { id: string; url: string | null; alt: string }[];
};

export const getListingDetail = cache(async function getListingDetail(
  id: string,
): Promise<ListingDetail | null> {
  const row = await prisma.listing.findUnique({
    where: { id },
    select: detailSelect,
  });
  if (!row) return null;
  if (row.deletedAt) return null;
  if (row.seller.status !== "ACTIVE") return null;

  const images = await Promise.all(
    row.images.map(async (image) => ({
      id: image.id,
      url: await imageUrl(image.storageKey, image.imageUrl),
      alt: `${row.title} photo`,
    })),
  );

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    listingType: row.listingType,
    price: row.price ? row.price.toString() : null,
    condition: row.condition,
    status: row.status,
    collectionLocation: row.collectionLocation,
    viewCount: row.viewCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    sellerId: row.sellerId,
    category: row.category,
    seller: {
      id: row.seller.id,
      name: row.seller.name,
      institution: row.seller.institution,
      profileImageUrl: row.seller.profileImageUrl,
      createdAt: row.seller.createdAt.toISOString(),
      status: row.seller.status,
      role: row.seller.role,
      emailVerifiedAt: row.seller.emailVerifiedAt?.toISOString() ?? null,
      whatsappContactEnabled: row.seller.whatsappContactEnabled,
    },
    images,
  };
});

export async function recordListingView(id: string): Promise<void> {
  try {
    await prisma.listing.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });
  } catch {
    // View counting must never block the page.
  }
}

export async function getSellerListings(
  sellerId: string,
): Promise<PublicListingCard[]> {
  const rows = await prisma.listing.findMany({
    where: { sellerId },
    select: cardSelect,
    orderBy: { createdAt: "desc" },
  });
  return Promise.all(rows.map((row) => toCard(row, new Set())));
}

export async function getSellerSummary(sellerId: string) {
  const [total, available, reserved, sold, favourites, views] = await Promise.all([
    prisma.listing.count({ where: { sellerId, deletedAt: null } }),
    prisma.listing.count({ where: { sellerId, deletedAt: null, status: "AVAILABLE" } }),
    prisma.listing.count({ where: { sellerId, deletedAt: null, status: "RESERVED" } }),
    prisma.listing.count({ where: { sellerId, deletedAt: null, status: "SOLD" } }),
    prisma.favourite.count({ where: { listing: { sellerId, deletedAt: null } } }),
    prisma.listing.aggregate({
      where: { sellerId, deletedAt: null },
      _sum: { viewCount: true },
    }),
  ]);
  return {
    total,
    available,
    reserved,
    sold,
    favourites,
    views: views._sum.viewCount ?? 0,
  };
}

export type FavouriteCard = PublicListingCard;

export async function getFavourites(
  userId: string,
): Promise<FavouriteCard[]> {
  const rows = await prisma.favourite.findMany({
    where: {
      userId,
      listing: {
        deletedAt: null,
        status: { not: "REMOVED" },
        seller: { status: "ACTIVE" },
      },
    },
    orderBy: { createdAt: "desc" },
    select: {
      listing: { select: cardSelect },
    },
  });
  const favourites = new Set(rows.map((row) => row.listing.id));
  return Promise.all(
    rows.map((row) => toCard(row.listing, favourites)),
  );
}

export async function getRelatedListings(
  categoryId: string,
  excludeId: string,
  viewerId?: string | null,
  take = 4,
): Promise<PublicListingCard[]> {
  const rows = await prisma.listing.findMany({
    where: {
      categoryId,
      id: { not: excludeId },
      deletedAt: null,
      status: { in: ["AVAILABLE", "RESERVED"] },
      seller: { status: "ACTIVE" },
    },
    select: cardSelect,
    orderBy: { createdAt: "desc" },
    take,
  });
  const favourites = await favouriteSet(viewerId);
  return Promise.all(rows.map((row) => toCard(row, favourites)));
}

export async function isFavourited(
  userId: string,
  listingId: string,
): Promise<boolean> {
  if (!userId) return false;
  const row = await prisma.favourite.findUnique({
    where: { userId_listingId: { userId, listingId } },
    select: { id: true },
  });
  return Boolean(row);
}
