import type { Metadata } from "next";
import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  Package,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Tag,
} from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { resolveAvatarUrl } from "@/lib/users";
import {
  getFavourites,
  getSellerListings,
  getSellerSummary,
} from "@/lib/listings/queries";
import { prisma } from "@/lib/db";
import { appConfig } from "@/config/app";
import { formatMonthYear, formatPrice, relativeTime } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert } from "@/components/ui/alert";
import { ListingGrid } from "@/components/listings/listing-grid";
import { CategoryIcon } from "@/components/category-icon";
import { LISTING_STATUS_LABELS } from "@/lib/constants";

export const metadata: Metadata = { title: "Your dashboard" };

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DashboardPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const user = await requireUser("/dashboard");
  const [favourites, listings, summary, favouriteCount, avatarUrl] = await Promise.all([
    getFavourites(user.id),
    getSellerListings(user.id),
    getSellerSummary(user.id),
    prisma.favourite.count({ where: { userId: user.id } }),
    resolveAvatarUrl(user.profileImageUrl),
  ]);

  const activeListings = listings.filter((listing) => listing.status !== "REMOVED");
  const savedPreview = favourites.slice(0, 4);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Your dashboard
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Welcome back, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Your saved items, listings and account at a glance.
          </p>
        </div>
        <Link href="/listings/new" className={buttonVariants()}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Sell an item
        </Link>
      </div>

      <div className="mt-6 space-y-3">
        {params.welcome === "1" ? (
          <Alert tone="success" title={`Welcome to ${appConfig.name}`}>
            Browse the marketplace, save items you like, or list something you no
            longer need. Add a WhatsApp number in{" "}
            <Link href="/profile" className="font-semibold underline">
              profile settings
            </Link>{" "}
            to let buyers contact you.
          </Alert>
        ) : null}
        {params.verified === "1" ? (
          <Alert tone="success">Your email address has been verified.</Alert>
        ) : null}
        {!user.emailVerifiedAt ? (
          <Alert tone="info" title="Verify your email address">
            Email verification helps keep the marketplace trustworthy.{" "}
            <Link href="/verify-email" className="font-semibold underline">
              Resend the verification email
            </Link>
            .
          </Alert>
        ) : null}
        {!user.whatsappContactEnabled ? (
          <Alert tone="warning" title="WhatsApp contact is off">
            Buyers cannot start a chat with you yet. Add your WhatsApp number and
            enable contact in{" "}
            <Link href="/profile" className="font-semibold underline">
              profile settings
            </Link>
            .
          </Alert>
        ) : null}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Saved items"
          value={favouriteCount}
          icon={<Heart className="h-5 w-5" />}
          hint="Listings you're watching"
        />
        <StatCard
          label="Your listings"
          value={summary.total}
          icon={<Package className="h-5 w-5" />}
          hint={`${summary.available} available`}
        />
        <StatCard
          label="Sold"
          value={summary.sold}
          icon={<Tag className="h-5 w-5" />}
          hint={`${summary.reserved} reserved`}
        />
        <StatCard
          label="Listing views"
          value={summary.views}
          icon={<Eye className="h-5 w-5" />}
          hint={`${summary.favourites} saves by buyers`}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-8">
          <section>
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">
                  Saved items
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Items you&apos;ve bookmarked for later.
                </p>
              </div>
              <Link
                href="/dashboard/favourites"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
              >
                View all
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <ListingGrid
              listings={savedPreview}
              returnTo="/dashboard"
              emptyState={
                <EmptyState
                  icon={<Bookmark className="h-5 w-5" />}
                  title="No saved items yet"
                  description="Tap the heart on a listing to keep it here. Saved items stay with your account across devices."
                  action={
                    <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
                      <Search className="h-4 w-4" aria-hidden="true" />
                      Browse the marketplace
                    </Link>
                  }
                />
              }
            />
          </section>

          <section>
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">
                  Your listings
                </h2>
                <p className="mt-1 text-sm text-muted">
                  A quick view of what you&apos;re offering.
                </p>
              </div>
              <Link
                href="/seller"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
              >
                Manage
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {activeListings.length > 0 ? (
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white shadow-sm">
                {activeListings.slice(0, 3).map((listing) => (
                  <div key={listing.id} className="flex items-center gap-3 p-3">
                    <Link
                      href={`/listings/${listing.id}`}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-brand-50"
                    >
                      {listing.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={listing.imageUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-brand-300">
                          <CategoryIcon name={listing.category.icon} />
                        </span>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/listings/${listing.id}`}
                        className="block truncate text-sm font-semibold text-ink hover:text-brand-700"
                      >
                        {listing.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {listing.listingType === "FREE" ? "Free" : formatPrice(listing.price)}{" "}
                        · {relativeTime(listing.createdAt)}
                      </p>
                    </div>
                    <Badge
                      tone={
                        listing.status === "AVAILABLE"
                          ? "green"
                          : listing.status === "RESERVED"
                            ? "amber"
                            : "neutral"
                      }
                    >
                      {LISTING_STATUS_LABELS[listing.status]}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Package className="h-5 w-5" />}
                title="You haven't listed anything yet"
                description="Got textbooks, a fan or a calculator you no longer need? List it in a couple of minutes."
                action={
                  <Link href="/listings/new" className={buttonVariants()}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create your first listing
                  </Link>
                }
              />
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <Avatar name={user.name} src={avatarUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-ink">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>

            <dl className="mt-4 space-y-3 border-t border-line pt-4 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Institution</dt>
                <dd className="truncate font-medium text-ink">
                  {user.institution ?? appConfig.institution}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Member since</dt>
                <dd className="font-medium text-ink">{formatMonthYear(user.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Email</dt>
                <dd className="flex items-center gap-1 font-medium">
                  {user.emailVerifiedAt ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Unverified
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">WhatsApp</dt>
                <dd>
                  {user.whatsappContactEnabled ? (
                    <Badge tone="green">Enabled</Badge>
                  ) : (
                    <Badge tone="neutral">Off</Badge>
                  )}
                </dd>
              </div>
            </dl>

            <Link
              href="/profile"
              className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4 w-full" })}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              Edit profile & settings
            </Link>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-ink">Quick actions</h2>
            <div className="mt-3 space-y-1">
              <QuickLink href="/listings" icon={<Search className="h-4 w-4" />} label="Browse listings" />
              <QuickLink href="/dashboard/favourites" icon={<Heart className="h-4 w-4" />} label="Saved items" />
              <QuickLink href="/seller" icon={<Package className="h-4 w-4" />} label="Seller dashboard" />
              <QuickLink href="/profile" icon={<MessageCircle className="h-4 w-4" />} label="WhatsApp settings" />
            </div>
          </div>

          <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 text-xs leading-relaxed text-brand-900">
            <p className="font-semibold">Selling tip</p>
            <p className="mt-1.5">
              Listings with several clear photos and an honest description get
              noticed faster. Mark items as reserved or sold to keep the marketplace
              accurate.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-medium text-ink transition hover:bg-paper"
    >
      <span className="text-brand-600">{icon}</span>
      {label}
      <ChevronRight className="ml-auto h-3.5 w-3.5 text-muted" aria-hidden="true" />
    </Link>
  );
}
