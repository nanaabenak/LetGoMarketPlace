"use client";

import { useActionState } from "react";
import { Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { adminReviewReportAction } from "@/actions/admin";
import { initialFormState } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AdminReportReviewForm({ reportId }: { reportId: string }) {
  const [state, formAction, pending] = useActionState(
    adminReviewReportAction,
    initialFormState,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="reportId" value={reportId} />

      {state.status === "success" && state.message ? (
        <Alert tone="success">{state.message}</Alert>
      ) : null}
      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="moderation-note"
          className="text-[13px] font-semibold text-ink"
        >
          Moderator note <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="moderation-note"
          name="note"
          rows={3}
          maxLength={1000}
          disabled={state.status === "success"}
          placeholder="Record why you dismissed or removed this listing."
          className="block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
        />
        <p className="text-[11px] text-muted">
          Notes are stored in the audit log for accountability.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          name="action"
          value="DISMISS"
          disabled={pending || state.status === "success"}
          className={buttonVariants({ variant: "outline", className: "flex-1" })}
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          )}
          Dismiss report — keep listing
        </button>
        <button
          type="submit"
          name="action"
          value="REMOVE_LISTING"
          disabled={pending || state.status === "success"}
          className={buttonVariants({ variant: "danger", className: "flex-1" })}
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          )}
          Remove listing
        </button>
      </div>

      <p className={cn("text-[11px] text-muted", state.status === "success" && "hidden")}>
        Removing the listing also closes all other open reports for that listing.
      </p>
    </form>
  );
}
