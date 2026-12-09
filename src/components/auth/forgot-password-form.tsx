"use client";

import { useActionState } from "react";
import { forgotPasswordAction } from "@/actions/auth";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Field, inputClassName } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(forgotPasswordAction, initialFormState);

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
        htmlFor="email"
        required
        error={firstFieldError(state, "email")}
        hint="We'll send a single-use link that expires in one hour."
      >
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          className={cn(inputClassName, "h-11")}
          aria-invalid={Boolean(firstFieldError(state, "email"))}
        />
      </Field>

      <SubmitButton className="w-full" size="lg" pendingText="Sending…">
        Send reset link
      </SubmitButton>
    </form>
  );
}
