"use client";

import { useActionState } from "react";
import { resetPasswordAction } from "@/actions/auth";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { PasswordInput } from "./password-input";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(resetPasswordAction, initialFormState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />

      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}

      <Field
        label="New password"
        htmlFor="password"
        required
        error={firstFieldError(state, "password")}
        hint="At least 8 characters with a letter and a number."
      >
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          placeholder="Choose a new password"
          ariaInvalid={Boolean(firstFieldError(state, "password"))}
        />
      </Field>

      <Field
        label="Confirm new password"
        htmlFor="confirmPassword"
        required
        error={firstFieldError(state, "confirmPassword")}
      >
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Repeat the new password"
          ariaInvalid={Boolean(firstFieldError(state, "confirmPassword"))}
        />
      </Field>

      <SubmitButton className="w-full" size="lg" pendingText="Updating…">
        Set new password
      </SubmitButton>
    </form>
  );
}
