import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Gift,
  MessageCircle,
  PackageOpen,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { appConfig } from "@/config/app";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getCategoriesWithCounts,
  getFreeListings,
  getMarketplaceStats,
  getRecentListings,
} from "@/lib/listings/queries";
import { CategoryIcon } from "@/components/category-icon";
import { ListingGrid } from "@/components/listings/listing-grid";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatPrice, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  const [recent, freeItems, categories, stats] = await Promise.all([
    getRecentListings(8, user?.id),
    getFreeListings(3, user?.id),
    getCategoriesWithCounts(),
    getMarketplaceStats(),
  ]);

  const topCategories = [...categories].sort((a, b) => b.count - a.count).slice(0, 5);
  const showcase = recent.slice(0, 2);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line bg-paper">
        <div className="pointer-events-none absolute inset-0 hero-grid opacity-60" />
        <div className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-brand-100/70 blur-3xl" />
        <div className="container-page relative grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-14 lg:py-20">
          <div className="animate-rise">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-[12px] font-semibold text-brand-800 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-accent-strong" aria-hidden="true" />
              {appConfig.institutionShort}&apos;s student marketplace
            </div>

            <h1 className="mt-4 max-w-2xl font-display text-[2.15rem] font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              Sell what you don&apos;t need.
              <br />
              <span className="relative whitespace-nowrap">
                <span className="relative z-10 text-brand-700">Find what you do.</span>
                <span
                  className="absolute inset-x-0 bottom-1 z-0 h-3 rounded-sm bg-accent/40 sm:h-4"
                  aria-hidden="true"
                />
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
              Textbooks, calculators, electronics, furniture and more — passed from
              one student to another. Buy affordably, sell quickly, or give something
              away for free.
            </p>

            <form
              action="/listings"
              method="get"
              role="search"
              className="mt-6 flex max-w-xl items-center gap-2 rounded-2xl border border-line bg-white p-1.5 shadow-lg shadow-ink/5 focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/10"
            >
              <Search className="ml-2.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
              <label htmlFor="home-search" className="sr-only">
                Search the marketplace
              </label>
              <input
                id="home-search"
                type="search"
                name="q"
                placeholder="What are you looking for?"
                className="h-10 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted/70"
              />
              <button
                type="submit"
                className={buttonVariants({ size: "md", className: "shrink-0" })}
              >
                Search
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-xs font-medium text-muted">Popular:</span>
              {topCategories.length > 0 ? (
                topCategories.map((category) => (
                  <Link
                    key={category.id}
                    href={`/listings?category=${category.slug}`}
                    className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-brand-300 hover:bg-brand-50"
                  >
                    {category.name.split(" & ")[0]}
                  </Link>
                ))
              ) : (
                <span className="text-xs text-muted">Categories coming soon</span>
              )}
              <Link
                href="/listings?type=FREE"
                className="rounded-full border border-amber-200 bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent-strong transition hover:bg-amber-100"
              >
                Free items
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                Verified contact flow
              </span>
              <span className="flex items-center gap-1.5">
                <MessageCircle className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                WhatsApp click-to-chat
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                Built for {appConfig.institutionShort}
              </span>
            </div>
          </div>

          {/* Fresh listings panel */}
          <div className="animate-rise lg:justify-self-end lg:w-full lg:max-w-md" style={{ animationDelay: "80ms" }}>
            <div className="rounded-2xl border border-line bg-white p-4 shadow-xl shadow-ink/5 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
                  Fresh on campus
                </h2>
                <Link
                  href="/listings"
                  className="text-xs font-semibold text-brand-700 underline-offset-2 hover:underline"
                >
                  View all
                </Link>
              </div>

              {showcase.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {showcase.map((listing) => (
                    <Link
                      key={listing.id}
                      href={`/listings/${listing.id}`}
                      className="group flex items-center gap-3 rounded-xl border border-transparent p-2 transition hover:border-line hover:bg-paper/70"
                    >
                      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-brand-50">
                        {listing.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={listing.imageUrl}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-brand-300">
                            <CategoryIcon name={listing.category.icon} />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink group-hover:text-brand-800">
                          {listing.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                          {listing.listingType === "FREE" ? (
                            <Badge tone="amber">Free</Badge>
                          ) : (
                            <span className="font-semibold text-ink">
                              {formatPrice(listing.price)}
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{relativeTime(listing.createdAt)}</span>
                        </span>
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-600"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-line bg-paper/60 px-4 py-6 text-center">
                  <PackageOpen className="mx-auto h-7 w-7 text-brand-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-ink">
                    No listings yet — be the first.
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Have a textbook or gadget you no longer use?
                  </p>
                  <Link
                    href={user ? "/listings/new" : "/register"}
                    className={buttonVariants({ size: "sm", className: "mt-3" })}
                  >
                    {user ? "Create a listing" : "Join and list an item"}
                  </Link>
                </div>
              )}

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                <div>
                  <p className="font-display text-lg font-bold text-ink">
                    {stats.activeListings}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                    Available
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-accent-strong">
                    {stats.freeListings}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                    Free
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-ink">
                    {stats.categories}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                    Categories
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="container-page scroll-mt-24 py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Browse by category
            </h2>
            <p className="mt-1.5 max-w-lg text-sm text-muted">
              From first-year textbooks to hostel essentials, find what you need
              without paying retail prices.
            </p>
          </div>
          <Link
            href="/listings"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            All listings
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/listings?category=${category.slug}`}
              className="group flex flex-col rounded-xl border border-line bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700 transition group-hover:bg-brand-100">
                <CategoryIcon name={category.icon} />
              </span>
              <span className="mt-3 text-[13px] font-semibold leading-snug text-ink">
                {category.name}
              </span>
              <span className="mt-1 text-[11px] text-muted">
                {category.count} {category.count === 1 ? "listing" : "listings"}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent listings */}
      <section className="border-y border-line bg-white/60 py-12 sm:py-16">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
                Just listed
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                Recently added
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                The latest items from students across campus.
              </p>
            </div>
            <Link
              href="/listings"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Browse all
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6">
            <ListingGrid
              listings={recent}
              returnTo="/"
              emptyState={
                <EmptyState
                  icon={<PackageOpen className="h-5 w-5" />}
                  title="Nothing has been listed yet"
                  description="The marketplace is ready and waiting for its first items. Be the student who starts the exchange."
                  action={
                    <Link href={user ? "/listings/new" : "/register"} className={buttonVariants()}>
                      {user ? "Create the first listing" : "Join and create a listing"}
                    </Link>
                  }
                />
              }
            />
          </div>
        </div>
      </section>

      {/* Free items */}
      <section className="container-page py-12 sm:py-16">
        <div className="overflow-hidden rounded-2xl border border-amber-200 bg-accent-soft/50">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[11px] font-semibold text-accent-strong">
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                Free to a good home
              </span>
              <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                Give it away. Help someone out.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                Not everything needs a price. Pass on books, clothes, kitchen items or
                gadgets you no longer use to a student who needs them.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/listings?type=FREE" className={buttonVariants({ size: "sm" })}>
                  Browse free items
                </Link>
                <Link
                  href={user ? "/listings/new" : "/register"}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Give something away
                </Link>
              </div>
            </div>

            <div>
              {freeItems.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  {freeItems.map((listing) => (
                    <Link
                      key={listing.id}
                      href={`/listings/${listing.id}`}
                      className="group overflow-hidden rounded-xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <span className="block aspect-[4/3] overflow-hidden bg-brand-50">
                        {listing.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={listing.imageUrl}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-brand-300">
                            <CategoryIcon name={listing.category.icon} />
                          </span>
                        )}
                      </span>
                      <span className="block p-3">
                        <span className="block truncate text-[13px] font-semibold text-ink">
                          {listing.title}
                        </span>
                        <span className="mt-1 flex items-center justify-between text-[11px] text-muted">
                          <Badge tone="amber">Free</Badge>
                          <span>{listing.collectionLocation.split(",")[0]}</span>
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-amber-300 bg-white/60 px-5 py-8 text-center">
                  <Gift className="mx-auto h-7 w-7 text-accent-strong" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-ink">
                    No free items right now
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Be the first to offer something useful for free.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="container-page scroll-mt-24 pb-12 sm:pb-16">
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Simple by design
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            How UMaT Exchange works
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted">
            No middlemen, no delivery logistics, no complicated payments — just
            students helping students.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: Users,
              title: "Create your account",
              text: "Sign up with your email, add your institution, and optionally set up WhatsApp contact.",
            },
            {
              step: "02",
              icon: Tag,
              title: "List or discover an item",
              text: "Add photos, a price or mark it free. Browse by category, condition and price range.",
            },
            {
              step: "03",
              icon: MessageCircle,
              title: "Chat and meet safely",
              text: "Start an editable WhatsApp chat, agree on a public campus meeting point, and inspect before paying.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="relative rounded-xl border border-line bg-white p-5 shadow-sm"
            >
              <span className="absolute right-4 top-4 font-display text-2xl font-extrabold text-brand-100">
                {item.step}
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-[15px] font-semibold text-ink">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col items-start gap-4 rounded-xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink">Meet safely on campus</h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                {appConfig.defaultCollectionGuidance} Never send money before seeing
                the item, and report anything that feels suspicious.
              </p>
            </div>
          </div>
          <Link href="/listings" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Start browsing
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page pb-16 sm:pb-20">
        <div className="relative overflow-hidden rounded-2xl bg-brand-900 px-6 py-10 sm:px-10 sm:py-12">
          <div className="absolute inset-0 hero-grid opacity-30" />
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-brand-700/50 blur-2xl" />
          <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Declutter. Earn. Help out.
              </p>
              <h2 className="mt-2 max-w-xl font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Have something sitting unused in your room?
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-brand-100/85">
                Turn it into cash or pass it on for free. Listing an item takes less
                than two minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={user ? "/listings/new" : "/register"}
                className={buttonVariants({ variant: "accent", size: "lg" })}
              >
                {user ? "Create a listing" : "Join the exchange"}
              </Link>
              <Link
                href="/listings"
                className="inline-flex h-12 items-center rounded-xl border border-white/20 px-5 text-[15px] font-semibold text-white transition hover:bg-white/10"
              >
                Browse items
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
