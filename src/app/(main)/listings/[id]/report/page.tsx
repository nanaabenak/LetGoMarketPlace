import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Flag } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getListingDetail } from "@/lib/listings/queries";
import { ReportForm } from "@/components/listings/report-form";
import { Alert } from "@/components/ui/alert";
import { CategoryIcon } from "@/components/category-icon";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Report a listing" };

export default async function ReportListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/listings/${id}/report`);
  const listing = await getListingDetail(id);
  if (!listing) notFound();

  if (listing.sellerId === user.id) {
    return (
      <div className="container-page py-12">
        <div className="mx-auto max-w-lg">
          <Alert tone="warning" title="This is your own listing">
            You cannot report your own listing. Use the seller dashboard or the
            listing page to edit or remove it.
          </Alert>
          <Link
            href={`/listings/${listing.id}`}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to listing
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mx-auto max-w-xl">
        <Link
          href={`/listings/${listing.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to listing
        </Link>

        <p className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-red-600">
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          Community safety
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">
          Report this listing
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Reports go to the platform moderators. They help keep the marketplace
          trustworthy for everyone.
        </p>

        <div className="mt-5 flex items-center gap-3 rounded-xl border border-line bg-white p-3 shadow-sm">
          <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-brand-50">
            {listing.images[0]?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={listing.images[0].url}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-brand-300">
                <CategoryIcon name={listing.category.icon} />
              </span>
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{listing.title}</p>
            <p className="mt-0.5 text-xs text-muted">
              {listing.listingType === "FREE" ? "Free" : formatPrice(listing.price)} ·{" "}
              {listing.seller.name}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <ReportForm listingId={listing.id} />
        </div>
      </div>
    </div>
  );
}
