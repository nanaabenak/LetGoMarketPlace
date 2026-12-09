import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { canPublishListings } from "@/lib/auth/verification";
import { requireEmailVerification } from "@/lib/env";
import { prisma } from "@/lib/db";
import { ListingForm } from "@/components/listings/listing-form";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Lightbulb, ShieldCheck } from "lucide-react";
import { appConfig } from "@/config/app";

export const metadata: Metadata = { title: "Create a listing" };

export default async function NewListingPage() {
  const user = await requireUser("/listings/new");
  const categories = await prisma.category.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });
  const canPublish = canPublishListings(user);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
          Sell or give away
        </p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Create a listing
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          Add clear photos and honest details. Your listing appears in the
          marketplace immediately.
        </p>
      </div>

      {!canPublish ? (
        <div className="mb-6">
          <Alert tone="warning" title="Verify your email to publish">
            {requireEmailVerification()
              ? "This marketplace requires email verification before publishing. Verify your address, then come back to publish your listing."
              : "Please verify your email address before publishing."}{" "}
            <Link href="/verify-email" className="font-semibold underline">
              Verify or resend the email
            </Link>
          </Alert>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className={!canPublish ? "pointer-events-none opacity-60" : undefined}>
          <ListingForm
            mode="create"
            categories={categories}
            cancelHref="/seller"
          />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Lightbulb className="h-4 w-4 text-accent-strong" aria-hidden="true" />
              Tips for a quick sale
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
              <li>Use natural light and a clean background for photos.</li>
              <li>Mention the model, size and any faults honestly.</li>
              <li>Price fairly — compare similar listings first.</li>
              <li>Choose a public campus meeting point, not your room.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-900">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              WhatsApp contact
            </p>
            <p className="mt-2 text-xs leading-relaxed text-brand-900/80">
              To let buyers chat with you, add your WhatsApp number in{" "}
              <Link href="/profile" className="font-semibold underline">
                profile settings
              </Link>{" "}
              and enable seller contact. Your number is never shown publicly.
            </p>
            {!user.whatsappContactEnabled ? (
              <Link
                href="/profile"
                className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}
              >
                Set up WhatsApp contact
              </Link>
            ) : null}
          </div>

          <div className="rounded-xl border border-line bg-white p-4 text-xs leading-relaxed text-muted shadow-sm">
            <p className="font-semibold text-ink">What can I list?</p>
            <p className="mt-1.5">
              Useful, legal items such as textbooks, electronics, calculators,
              furniture and clothing. Prohibited or dangerous items will be removed.
            </p>
            <p className="mt-2">
              {appConfig.defaultCollectionGuidance}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
