import Link from "next/link";
import { Compass, Home, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center">
      <Logo />
      <p className="mt-10 font-display text-6xl font-extrabold text-brand-200">404</p>
      <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">
        This page could not be found
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
        The page may have moved, or the listing may have been sold or removed. Try
        browsing the marketplace instead.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/" className={buttonVariants()}>
          <Home className="h-4 w-4" aria-hidden="true" />
          Back home
        </Link>
        <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
          <Search className="h-4 w-4" aria-hidden="true" />
          Browse listings
        </Link>
      </div>
      <p className="mt-8 flex items-center gap-1.5 text-xs text-muted">
        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
        Looking for something specific? Use the search bar at the top of the page.
      </p>
    </div>
  );
}
