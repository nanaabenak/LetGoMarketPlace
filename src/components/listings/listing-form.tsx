"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Gift, Info, Tag } from "lucide-react";
import {
  createListingAction,
  updateListingAction,
} from "@/actions/listings";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Field, inputClassName, selectClassName } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  ImageUploader,
  type UploadedImage,
} from "@/components/listings/image-uploader";
import {
  CONDITION_LABELS,
  CONDITION_DESCRIPTIONS,
  LISTING_STATUS_LABELS,
} from "@/lib/constants";
import { conditions } from "@/lib/listing-options";
import { appConfig } from "@/config/app";
import { cn } from "@/lib/utils";

type CategoryOption = { id: string; name: string };

export type ListingFormInitial = {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  listingType: "SALE" | "FREE";
  price: string;
  condition: "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
  collectionLocation: string;
  status: "AVAILABLE" | "RESERVED" | "SOLD";
  images: UploadedImage[];
};

export function ListingForm({
  mode,
  categories,
  initial,
  cancelHref,
}: {
  mode: "create" | "edit";
  categories: CategoryOption[];
  initial?: ListingFormInitial;
  cancelHref: string;
}) {
  const action = mode === "create" ? createListingAction : updateListingAction;
  const [state, formAction] = useActionState(action, initialFormState);
  const [listingType, setListingType] = useState<"SALE" | "FREE">(
    initial?.listingType ?? "SALE",
  );

  return (
    <form action={formAction} className="space-y-6">
      {mode === "edit" && initial ? (
        <input type="hidden" name="listingId" value={initial.id} />
      ) : null}

      {state.status === "error" && state.message ? (
        <Alert tone="error">
          {state.message}
          {state.requiresAuth ? (
            <>
              {" "}
              <Link
                href={`/login?next=${encodeURIComponent(
                  mode === "create" ? "/listings/new" : `/listings/${initial?.id}/edit`,
                )}`}
                className="font-semibold underline"
              >
                Sign in
              </Link>
            </>
          ) : null}
          {state.requiresVerification ? (
            <>
              {" "}
              <Link href="/profile" className="font-semibold underline">
                Verify your email
              </Link>
            </>
          ) : null}
        </Alert>
      ) : null}

      <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-ink">What are you listing?</h2>
        <p className="mt-1 text-sm text-muted">
          Give buyers the details they need to decide.
        </p>

        <div className="mt-5 space-y-5">
          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold text-ink">
              Listing type <span className="text-red-600">*</span>
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition",
                  listingType === "SALE"
                    ? "border-brand-500 bg-brand-50/70 ring-2 ring-brand-500/15"
                    : "border-line bg-white hover:border-brand-200",
                )}
              >
                <input
                  type="radio"
                  name="listingType"
                  value="SALE"
                  checked={listingType === "SALE"}
                  onChange={() => setListingType("SALE")}
                  className="mt-1 accent-[var(--brand-600)]"
                />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Tag className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    For sale
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    Set a price in Ghana cedis.
                  </span>
                </span>
              </label>

              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition",
                  listingType === "FREE"
                    ? "border-accent bg-accent-soft/60 ring-2 ring-accent/20"
                    : "border-line bg-white hover:border-amber-200",
                )}
              >
                <input
                  type="radio"
                  name="listingType"
                  value="FREE"
                  checked={listingType === "FREE"}
                  onChange={() => setListingType("FREE")}
                  className="mt-1 accent-[var(--brand-600)]"
                />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Gift className="h-4 w-4 text-accent-strong" aria-hidden="true" />
                    Free giveaway
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    Pass it on to another student.
                  </span>
                </span>
              </label>
            </div>
          </fieldset>

          <Field
            label="Item title"
            htmlFor="title"
            required
            error={firstFieldError(state, "title")}
            hint="Be specific: e.g. “Casio FX-991EX scientific calculator”."
          >
            <input
              id="title"
              name="title"
              type="text"
              required
              minLength={3}
              maxLength={120}
              defaultValue={initial?.title}
              placeholder="What are you selling or giving away?"
              className={cn(inputClassName, "h-11")}
              aria-invalid={Boolean(firstFieldError(state, "title"))}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Category"
              htmlFor="categoryId"
              required
              error={firstFieldError(state, "categoryId")}
            >
              <select
                id="categoryId"
                name="categoryId"
                required
                defaultValue={initial?.categoryId ?? ""}
                className={selectClassName}
                aria-invalid={Boolean(firstFieldError(state, "categoryId"))}
              >
                <option value="">Choose a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>

            {listingType === "SALE" ? (
              <Field
                label="Price (GH₵)"
                htmlFor="price"
                required
                error={firstFieldError(state, "price")}
                hint="Enter 0 only if you want to give it away — use Free instead."
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                    GH₵
                  </span>
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="0.01"
                    max="1000000"
                    step="0.01"
                    inputMode="decimal"
                    required
                    defaultValue={initial?.price}
                    placeholder="0.00"
                    className={cn(inputClassName, "h-11 pl-12")}
                    aria-invalid={Boolean(firstFieldError(state, "price"))}
                  />
                </div>
              </Field>
            ) : (
              <div className="flex items-end">
                <div className="flex w-full items-center gap-2 rounded-xl border border-amber-200 bg-accent-soft/50 px-4 py-3 text-sm text-accent-strong">
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  This listing will be shown as <strong>FREE</strong>.
                </div>
              </div>
            )}
          </div>

          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold text-ink">
              Condition <span className="text-red-600">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {conditions.map((option) => (
                <label
                  key={option.value}
                  className="cursor-pointer rounded-xl border border-line bg-white p-3 text-center transition has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:ring-2 has-[:checked]:ring-brand-500/15 hover:border-brand-200"
                >
                  <input
                    type="radio"
                    name="condition"
                    value={option.value}
                    required
                    defaultChecked={(initial?.condition ?? "GOOD") === option.value}
                    className="sr-only"
                  />
                  <span className="block text-sm font-semibold text-ink">
                    {CONDITION_LABELS[option.value]}
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              {CONDITION_DESCRIPTIONS[(initial?.condition ?? "GOOD") as keyof typeof CONDITION_DESCRIPTIONS] ??
                "Choose the option that best describes your item."}
            </p>
            {firstFieldError(state, "condition") ? (
              <p className="mt-1 text-xs font-medium text-red-600">
                {firstFieldError(state, "condition")}
              </p>
            ) : null}
          </fieldset>

          <Field
            label="Description"
            htmlFor="description"
            required
            error={firstFieldError(state, "description")}
            hint="Mention age, defects, what's included and why you're selling. At least 20 characters."
          >
            <textarea
              id="description"
              name="description"
              required
              minLength={20}
              maxLength={5000}
              rows={7}
              defaultValue={initial?.description}
              placeholder="Describe the item honestly — condition, size, model, anything a buyer should know."
              className={cn(inputClassName, "py-3 leading-relaxed")}
              aria-invalid={Boolean(firstFieldError(state, "description"))}
            />
          </Field>

          <Field
            label="Collection location"
            htmlFor="collectionLocation"
            required
            error={firstFieldError(state, "collectionLocation")}
            hint="A campus landmark or meeting point is safer than a hostel room number."
          >
            <input
              id="collectionLocation"
              name="collectionLocation"
              type="text"
              required
              minLength={3}
              maxLength={160}
              defaultValue={initial?.collectionLocation}
              placeholder="e.g. Main library entrance, UMaT campus"
              className={cn(inputClassName, "h-11")}
              aria-invalid={Boolean(firstFieldError(state, "collectionLocation"))}
            />
          </Field>

          {mode === "edit" ? (
            <Field
              label="Availability"
              htmlFor="status"
              error={firstFieldError(state, "status")}
              hint="Mark as reserved once you agree with a buyer, and sold once it's gone."
            >
              <select
                id="status"
                name="status"
                defaultValue={initial?.status ?? "AVAILABLE"}
                className={selectClassName}
              >
                {(["AVAILABLE", "RESERVED", "SOLD"] as const).map((status) => (
                  <option key={status} value={status}>
                    {LISTING_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-ink">Photos</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          Add up to {appConfig.maxImagesPerListing} clear photos. Listings with real
          photos get more interest.
        </p>
        <ImageUploader initialImages={initial?.images ?? []} />
        {firstFieldError(state, "imageKeys") ? (
          <p className="mt-2 text-xs font-medium text-red-600">
            {firstFieldError(state, "imageKeys")}
          </p>
        ) : null}
      </section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link href={cancelHref} className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
        <SubmitButton
          pendingText={mode === "create" ? "Publishing…" : "Saving…"}
          size="lg"
        >
          {mode === "create" ? "Publish listing" : "Save changes"}
        </SubmitButton>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-line bg-white/60 p-4 text-xs leading-relaxed text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
        <p>
          Listings are reviewed when reported. Never share bank details or send money
          before inspecting an item. Meet in a public place on campus.
        </p>
      </div>
    </form>
  );
}
