"use client";

import { useActionState } from "react";
import { reportListingAction } from "@/actions/reports";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { REPORT_REASON_LABELS, REPORT_REASONS } from "@/lib/constants";
import { Alert } from "@/components/ui/alert";
import { Field, inputClassName, selectClassName } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";

export function ReportForm({ listingId }: { listingId: string }) {
  const [state, formAction] = useActionState(reportListingAction, initialFormState);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="listingId" value={listingId} />

      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}

      <Field
        label="What is the problem?"
        htmlFor="reason"
        required
        error={firstFieldError(state, "reason")}
      >
        <select
          id="reason"
          name="reason"
          required
          defaultValue=""
          className={selectClassName}
          aria-invalid={Boolean(firstFieldError(state, "reason"))}
        >
          <option value="" disabled>
            Choose a reason
          </option>
          {REPORT_REASONS.map((reason) => (
            <option key={reason} value={reason}>
              {REPORT_REASON_LABELS[reason]}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="Additional details"
        htmlFor="description"
        error={firstFieldError(state, "description")}
        hint="Tell the moderators what you noticed. Required when choosing “Other concern”."
      >
        <textarea
          id="description"
          name="description"
          rows={5}
          maxLength={1000}
          placeholder="Explain the issue as clearly as you can."
          className={cn(inputClassName, "py-3 leading-relaxed")}
          aria-invalid={Boolean(firstFieldError(state, "description"))}
        />
      </Field>

      <div className="rounded-xl border border-line bg-paper/60 p-4 text-xs leading-relaxed text-muted">
        Reports are private. The seller is not told who reported their listing.
        False or abusive reports may affect your account.
      </div>

      <SubmitButton pendingText="Submitting report…">Submit report</SubmitButton>
    </form>
  );
}
