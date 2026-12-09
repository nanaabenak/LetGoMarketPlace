import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { canManageListing } from "@/lib/permissions";
import { imageUrl } from "@/lib/storage";
import { ListingForm, type ListingFormInitial } from "@/components/listings/listing-form";

export const metadata: Metadata = { title: "Edit listing" };

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/listings/${id}/edit`);

  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true,
      sellerId: true,
      title: true,
      description: true,
      categoryId: true,
      listingType: true,
      price: true,
      condition: true,
      collectionLocation: true,
      status: true,
      deletedAt: true,
      images: {
        select: { id: true, storageKey: true, imageUrl: true, displayOrder: true },
        orderBy: { displayOrder: "asc" },
      },
    },
  });

  if (!listing || listing.deletedAt || listing.status === "REMOVED") notFound();
  if (!canManageListing(user, listing)) notFound();

  const categories = await prisma.category.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });

  const initial: ListingFormInitial = {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    categoryId: listing.categoryId,
    listingType: listing.listingType,
    price: listing.price ? listing.price.toString() : "",
    condition: listing.condition,
    collectionLocation: listing.collectionLocation,
    status: listing.status as "AVAILABLE" | "RESERVED" | "SOLD",
    images: await Promise.all(
      listing.images.map(async (image) => ({
        key: image.storageKey,
        url: (await imageUrl(image.storageKey, image.imageUrl)) ?? "",
      })),
    ),
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-6">
        <Link
          href={`/listings/${listing.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to listing
        </Link>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Edit listing
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Update the details, photos or availability of your listing.
        </p>
      </div>

      <div className="max-w-3xl">
        <ListingForm
          mode="edit"
          categories={categories}
          initial={{
            ...initial,
            images: initial.images.filter((image) => image.url),
          }}
          cancelHref={`/listings/${listing.id}`}
        />
      </div>
    </div>
  );
}
