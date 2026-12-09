import Link from "next/link";
import { Home, Search, PackageOpen } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function MainNotFound() {
  return (
    <div className="container-page py-16 sm:py-24">
      <EmptyState
        icon={<PackageOpen className="h-6 w-6" />}
        title="We couldn't find that page"
        description="The listing may have been sold, removed by its owner, or the link may be incorrect. Browse the marketplace for something similar."
        className="mx-auto max-w-xl"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              <Home className="h-4 w-4" aria-hidden="true" />
              Back home
            </Link>
            <Link href="/listings" className={buttonVariants()}>
              <Search className="h-4 w-4" aria-hidden="true" />
              Browse listings
            </Link>
          </div>
        }
      />
    </div>
  );
}
