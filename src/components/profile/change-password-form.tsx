"use client";

import { useActionState } from "react";
import { changePasswordAction } from "@/actions/auth";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { PasswordInput } from "@/components/auth/password-input";

export function ChangePasswordForm() {
  const [state, formAction] = useActionState(changePasswordAction, initialFormState);

  return (
    <form action={formAction} className="space-y-4">
      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert tone="success">{state.message}</Alert>
      ) : null}

      <Field
        label="Current password"
        htmlFor="currentPassword"
        required
        error={firstFieldError(state, "currentPassword")}
      >
        <PasswordInput
          id="currentPassword"
          name="currentPassword"
          autoComplete="current-password"
          ariaInvalid={Boolean(firstFieldError(state, "currentPassword"))}
        />
      </Field>

      <Field
        label="New password"
        htmlFor="newPassword"
        required
        error={firstFieldError(state, "password")}
        hint="At least 8 characters with a letter and a number."
      >
        <PasswordInput
          id="newPassword"
          name="password"
          autoComplete="new-password"
          minLength={8}
          ariaInvalid={Boolean(firstFieldError(state, "password"))}
        />
      </Field>

      <Field
        label="Confirm new password"
        htmlFor="confirmNewPassword"
        required
        error={firstFieldError(state, "confirmPassword")}
      >
        <PasswordInput
          id="confirmNewPassword"
          name="confirmPassword"
          autoComplete="new-password"
          ariaInvalid={Boolean(firstFieldError(state, "confirmPassword"))}
        />
      </Field>

      <SubmitButton variant="outline" pendingText="Updating password…">
        Update password
      </SubmitButton>
    </form>
  );
}
