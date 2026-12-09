"use client";

import { useActionState } from "react";
import { verifyEmailAction, resendVerificationAction } from "@/actions/auth";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Field, inputClassName } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";

export function VerifyEmailForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(verifyEmailAction, initialFormState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}
      <SubmitButton className="w-full" size="lg" pendingText="Verifying…">
        Verify my email
      </SubmitButton>
    </form>
  );
}

export function ResendVerificationForm({ email = "" }: { email?: string }) {
  const [state, formAction] = useActionState(resendVerificationAction, initialFormState);

  return (
    <form action={formAction} className="space-y-4">
      {state.status === "success" && state.message ? (
        <Alert tone="success">{state.message}</Alert>
      ) : null}
      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}

      <Field
        label="Email address"
        htmlFor="resend-email"
        required
        error={firstFieldError(state, "email")}
      >
        <input
          id="resend-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={email}
          placeholder="you@example.com"
          className={cn(inputClassName, "h-11")}
          aria-invalid={Boolean(firstFieldError(state, "email"))}
        />
      </Field>

      <SubmitButton variant="outline" className="w-full" pendingText="Sending…">
        Resend verification email
      </SubmitButton>
    </form>
  );
}
