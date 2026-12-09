import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { AccountLink, type HeaderUser } from "@/components/layout/user-menu";
import { MobileNav } from "@/components/layout/mobile-nav";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader({ user }: { user: HeaderUser | null }) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur-md">
        <div className="container-page flex h-16 items-center gap-3 sm:gap-5">
          <Logo />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            <Link
              href="/listings"
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink transition hover:bg-ink/5"
            >
              Browse
            </Link>
            <Link
              href="/listings?type=FREE"
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink transition hover:bg-ink/5"
            >
              Free items
            </Link>
            <Link
              href="/#how-it-works"
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink transition hover:bg-ink/5"
            >
              How it works
            </Link>
          </nav>

          <form
            action="/listings"
            method="get"
            role="search"
            className="ml-auto hidden w-full max-w-xs items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 shadow-sm transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/10 md:flex"
          >
            <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <label htmlFor="header-search" className="sr-only">
              Search listings
            </label>
            <input
              id="header-search"
              type="search"
              name="q"
              placeholder="Search textbooks, phones…"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </form>

          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            {user ? (
              <Link
                href="/listings/new"
                className={buttonVariants({ size: "sm", className: "hidden sm:inline-flex" })}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Sell an item
              </Link>
            ) : (
              <Link
                href="/register"
                className={buttonVariants({ size: "sm", className: "hidden sm:inline-flex" })}
              >
                Join the exchange
              </Link>
            )}
            <AccountLink user={user} />
          </div>
        </div>
      </header>
      <MobileNav signedIn={Boolean(user)} />
    </>
  );
}
