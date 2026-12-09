import Link from "next/link";
import { appConfig } from "@/config/app";
import { Logo } from "@/components/layout/logo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-white">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            {appConfig.tagline} {appConfig.supportNote}
          </p>
          <p className="mt-4 text-sm text-muted">
            <a
              href={`mailto:${appConfig.contactEmail}`}
              className="font-medium text-brand-700 underline-offset-4 hover:underline"
            >
              {appConfig.contactEmail}
            </a>
          </p>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
            Explore
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <Link href="/listings" className="hover:text-ink hover:underline">
                All listings
              </Link>
            </li>
            <li>
              <Link
                href="/listings?type=FREE"
                className="hover:text-ink hover:underline"
              >
                Free items
              </Link>
            </li>
            <li>
              <Link
                href="/listings?type=SALE"
                className="hover:text-ink hover:underline"
              >
                Items for sale
              </Link>
            </li>
            <li>
              <Link href="/#categories" className="hover:text-ink hover:underline">
                Categories
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
            Your account
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <Link href="/listings/new" className="hover:text-ink hover:underline">
                Sell an item
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="hover:text-ink hover:underline">
                Buyer dashboard
              </Link>
            </li>
            <li>
              <Link href="/seller" className="hover:text-ink hover:underline">
                Seller dashboard
              </Link>
            </li>
            <li>
              <Link href="/profile" className="hover:text-ink hover:underline">
                Profile settings
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
            Stay safe
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>Meet in busy public campus spots.</li>
            <li>Inspect items before paying.</li>
            <li>Never send money in advance.</li>
            <li>
              <Link
                href="/listings"
                className="hover:text-ink hover:underline"
              >
                Report a suspicious listing
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col items-start justify-between gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {appConfig.name}. A student-run
            marketplace for {appConfig.institutionShort}.
          </p>
          <p>
            {appConfig.institution} · {appConfig.campus}
          </p>
        </div>
      </div>
    </footer>
  );
}
