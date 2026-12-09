import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Eye,
  Flag,
  MapPin,
  PackageOpen,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { appConfig } from "@/config/app";
import { appUrl } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { canManageListing } from "@/lib/permissions";
import {
  getListingDetail,
  getRelatedListings,
  isFavourited,
  recordListingView,
} from "@/lib/listings/queries";
import {
  CONDITION_DESCRIPTIONS,
  CONDITION_LABELS,
  LISTING_STATUS_LABELS,
} from "@/lib/constants";
import { formatDate, formatMonthYear, formatPrice, relativeTime, truncate } from "@/lib/utils";
import { resolveAvatarUrl } from "@/lib/users";
import { ListingGallery } from "@/components/listings/listing-gallery";
import { FavouriteButton } from "@/components/listings/favourite-button";
import { ShareButton } from "@/components/listings/share-button";
import { WhatsAppContactButton } from "@/components/listings/whatsapp-contact-button";
import { ListingGrid } from "@/components/listings/listing-grid";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import {
  deleteListingAction,
  updateListingStatusAction,
} from "@/actions/listings";
import { adminRemoveListingAction } from "@/actions/admin";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const listing = await getListingDetail(id);
  if (!listing) return { title: "Listing not found" };

  const image =
    listing.images.find((item) => item.url)?.url ??
    undefined;
  const absoluteImage =
    image?.startsWith("/") ? `${appUrl()}${image}` : image;

  return {
    title: listing.title,
    description: truncate(listing.description, 155),
    openGraph: {
      title: listing.title,
      description: truncate(listing.description, 155),
      type: "article",
      images: absoluteImage ? [{ url: absoluteImage }] : undefined,
    },
  };
}

export default async function ListingDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const query = await searchParams;
  const listing = await getListingDetail(id);
  if (!listing) notFound();

  const user = await getCurrentUser();
  const [favourited, related, sellerAvatar] = await Promise.all([
    user ? isFavourited(user.id, listing.id) : Promise.resolve(false),
    getRelatedListings(listing.category.id, listing.id, user?.id, 4),
    resolveAvatarUrl(listing.seller.profileImageUrl),
  ]);

  if (!canManageListing(user, listing)) {
    await recordListingView(listing.id);
  }

  const isOwner = user?.id === listing.sellerId;
  const isAdmin = user?.role === "ADMIN";
  const canManage = canManageListing(user, listing);
  const isFree = listing.listingType === "FREE";
  const sold = listing.status === "SOLD";
  const sellerEnabled = listing.seller.whatsappContactEnabled;
  const canContact = !sold && sellerEnabled;
  const unavailableReason = sold
    ? "This item has been marked as sold."
    : !sellerEnabled
      ? "This seller has not enabled WhatsApp contact for their listings."
      : undefined;

  const statusTone =
    listing.status === "AVAILABLE"
      ? "green"
      : listing.status === "RESERVED"
        ? "amber"
        : "neutral";

  return (
    <div className="container-page py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href="/" className="hover:text-ink hover:underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/listings" className="hover:text-ink hover:underline">
          Marketplace
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={`/listings?category=${listing.category.slug}`}
          className="hover:text-ink hover:underline"
        >
          {listing.category.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="max-w-[16rem] truncate text-ink">{listing.title}</span>
      </nav>

      <div className="space-y-3">
        {query.created === "1" ? (
          <Alert tone="success" title="Your listing is live">
            Buyers can now find it in the marketplace.{" "}
            <Link href="/seller" className="font-semibold underline">
              Manage your listings
            </Link>
          </Alert>
        ) : null}
        {query.updated === "1" ? (
          <Alert tone="success">Your listing has been updated.</Alert>
        ) : null}
        {query.reported === "1" ? (
          <Alert tone="success">
            Thanks for the report. A moderator will review this listing.
          </Alert>
        ) : null}
        {sold ? (
          <Alert tone="warning" title="This item has been sold">
            Contact is disabled for sold items. Browse the marketplace for similar
            items still available.
          </Alert>
        ) : null}
      </div>

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <ListingGallery images={listing.images} title={listing.title} />

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone}>{LISTING_STATUS_LABELS[listing.status]}</Badge>
              <Link
                href={`/listings?category=${listing.category.slug}`}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                {listing.category.name}
              </Link>
              <span className="text-xs text-muted" aria-hidden="true">·</span>
              <span className="text-xs text-muted">
                {CONDITION_LABELS[listing.condition]}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-3xl">
              {listing.title}
            </h1>

            <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                {isFree ? (
                  <p className="font-display text-3xl font-extrabold text-accent-strong">
                    FREE
                  </p>
                ) : (
                  <p className="font-display text-3xl font-extrabold text-ink">
                    {formatPrice(listing.price)}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted">
                  Listed {relativeTime(listing.createdAt)} ·{" "}
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    {listing.viewCount + (canManage ? 0 : 1)} views
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ShareButton
                  title={listing.title}
                  url={`${appUrl()}/listings/${listing.id}`}
                />
                {!isOwner ? (
                  <FavouriteButton
                    listingId={listing.id}
                    initialFavourite={favourited}
                    returnTo={`/listings/${listing.id}`}
                    withLabel
                    className="w-32"
                  />
                ) : null}
              </div>
            </div>
          </div>

          <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-ink">Description</h2>
            <p className="listing-description mt-3 text-sm leading-7 text-ink/85">
              {listing.description}
            </p>
          </section>

          <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-ink">Item details</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Detail label="Condition" value={CONDITION_LABELS[listing.condition]} hint={CONDITION_DESCRIPTIONS[listing.condition]} />
              <Detail label="Category" value={listing.category.name} />
              <Detail
                label="Collection point"
                value={listing.collectionLocation}
                icon={<MapPin className="h-4 w-4" aria-hidden="true" />}
              />
              <Detail
                label="Listed on"
                value={formatDate(listing.createdAt)}
                icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
              />
            </dl>
            <div className="mt-5 rounded-xl border border-brand-100 bg-brand-50/60 p-4">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-brand-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Collection guidance:</strong>{" "}
                  {appConfig.defaultCollectionGuidance}
                </span>
              </p>
            </div>
          </section>

          {canManage ? (
            <section className="rounded-2xl border border-brand-200 bg-brand-50/40 p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    {isOwner ? "Manage your listing" : "Moderator actions"}
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {isOwner
                      ? "Update availability, edit details or remove the listing."
                      : "You are viewing this as an administrator."}
                  </p>
                </div>
                <Link
                  href={`/listings/${listing.id}/edit`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit listing
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {listing.status !== "SOLD" ? (
                  <StatusForm
                    listingId={listing.id}
                    status="SOLD"
                    label="Mark as sold"
                    returnTo={`/listings/${listing.id}`}
                  />
                ) : (
                  <StatusForm
                    listingId={listing.id}
                    status="AVAILABLE"
                    label="Mark as available"
                    returnTo={`/listings/${listing.id}`}
                  />
                )}
                {listing.status !== "RESERVED" && listing.status !== "SOLD" ? (
                  <StatusForm
                    listingId={listing.id}
                    status="RESERVED"
                    label="Mark as reserved"
                    returnTo={`/listings/${listing.id}`}
                  />
                ) : null}
                {listing.status === "RESERVED" ? (
                  <StatusForm
                    listingId={listing.id}
                    status="AVAILABLE"
                    label="Mark as available"
                    returnTo={`/listings/${listing.id}`}
                  />
                ) : null}

                {isOwner ? (
                  <form action={deleteListingAction}>
                    <input type="hidden" name="listingId" value={listing.id} />
                    <input type="hidden" name="returnTo" value="/seller" />
                    <ConfirmSubmitButton
                      message="Delete this listing? It will be removed from the marketplace. This cannot be undone."
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete listing
                    </ConfirmSubmitButton>
                  </form>
                ) : (
                  <form action={adminRemoveListingAction}>
                    <input type="hidden" name="listingId" value={listing.id} />
                    <input type="hidden" name="returnTo" value="/admin/listings" />
                    <ConfirmSubmitButton message="Remove this listing from the marketplace?">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Remove as moderator
                    </ConfirmSubmitButton>
                  </form>
                )}
              </div>
            </section>
          ) : null}

          {!isOwner ? (
            <div className="flex items-start gap-2 text-xs text-muted">
              <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <p>
                Something wrong with this listing?{" "}
                <Link
                  href={
                    user
                      ? `/listings/${listing.id}/report`
                      : `/login?next=${encodeURIComponent(`/listings/${listing.id}/report`)}`
                  }
                  className="font-semibold text-brand-700 underline-offset-2 hover:underline"
                >
                  Report it to a moderator
                </Link>
                .
              </p>
            </div>
          ) : null}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Seller
            </h2>
            <div className="mt-3 flex items-start gap-3">
              <Avatar name={listing.seller.name} src={sellerAvatar} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-ink">
                  {listing.seller.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {listing.seller.institution ?? appConfig.institution}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  Member since {formatMonthYear(listing.seller.createdAt)}
                </p>
                {listing.seller.emailVerifiedAt ? (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Email verified
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-4">
              {isOwner ? (
                <div className="rounded-xl border border-brand-100 bg-brand-50/70 p-3 text-center text-xs text-brand-900">
                  This is your listing. Buyers will see a button to chat with you on
                  WhatsApp when contact is enabled.
                </div>
              ) : (
                <WhatsAppContactButton
                  listingId={listing.id}
                  canContact={canContact && !isAdmin ? canContact : canContact}
                  unavailableReason={unavailableReason}
                  signedIn={Boolean(user)}
                />
              )}
            </div>

            {!isOwner && !canContact ? (
              <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                You can still save this item and check back later.
              </p>
            ) : null}

            <div className="mt-4 border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
              <p className="font-semibold text-ink">Stay safe when meeting</p>
              <ul className="mt-1.5 space-y-1">
                <li>Meet in a busy, public campus location.</li>
                <li>Inspect the item before paying.</li>
                <li>Never send money in advance.</li>
              </ul>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4 text-xs text-muted shadow-sm">
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <PackageOpen className="h-4 w-4 text-brand-600" aria-hidden="true" />
              About this listing
            </p>
            <p className="mt-2 leading-relaxed">
              Listed {relativeTime(listing.createdAt)}
              {listing.updatedAt !== listing.createdAt
                ? ` · updated ${relativeTime(listing.updatedAt)}`
                : ""}
              . WhatsApp contact is provided by the seller and only opens when you
              choose to chat.
            </p>
            <Link
              href={`/listings?category=${listing.category.slug}`}
              className="mt-3 inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              More in {listing.category.name}
            </Link>
          </div>
        </aside>
      </div>

      {related.length > 0 ? (
        <section className="mt-12 border-t border-line pt-8">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                More in {listing.category.name}
              </h2>
              <p className="mt-1 text-sm text-muted">
                Other items students are offering right now.
              </p>
            </div>
            <Link
              href={`/listings?category=${listing.category.slug}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View all
            </Link>
          </div>
          <ListingGrid listings={related} returnTo={`/listings/${listing.id}`} />
        </section>
      ) : null}
    </div>
  );
}

function Detail({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">
        {label}
      </dt>
      <dd className="mt-1 flex items-start gap-1.5 text-sm font-medium text-ink">
        {icon ? <span className="mt-0.5 text-brand-600">{icon}</span> : null}
        <span>{value}</span>
      </dd>
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}

function StatusForm({
  listingId,
  status,
  label,
  returnTo,
}: {
  listingId: string;
  status: "AVAILABLE" | "RESERVED" | "SOLD";
  label: string;
  returnTo: string;
}) {
  return (
    <form action={updateListingStatusAction}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <button
        type="submit"
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        {label}
      </button>
    </form>
  );
}
