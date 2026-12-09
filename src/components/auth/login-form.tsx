"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/actions/auth";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Field, inputClassName } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { PasswordInput } from "./password-input";
import { cn } from "@/lib/utils";

export function LoginForm({ next = "" }: { next?: string }) {
  const [state, formAction] = useActionState(loginAction, initialFormState);

  return (
    <form action={formAction} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {state.status === "error" && state.message ? (
        <Alert tone="error">
          {state.message}
          {state.requiresVerification ? (
            <>
              {" "}
              <Link href="/verify-email" className="font-semibold underline">
                Resend verification email
              </Link>
            </>
          ) : null}
        </Alert>
      ) : null}

      <Field label="Email address" htmlFor="email" required error={firstFieldError(state, "email")}>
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

      <Field label="Password" htmlFor="password" required error={firstFieldError(state, "password")}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          placeholder="Your password"
          ariaInvalid={Boolean(firstFieldError(state, "password"))}
        />
      </Field>

      <div className="flex items-center justify-end">
        <Link
          href="/forgot-password"
          className="text-[13px] font-semibold text-brand-700 underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <SubmitButton size="lg" className="w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>

      <p className="pt-1 text-center text-sm text-muted">
        New to the exchange?{" "}
        <Link href="/register" className="font-semibold text-brand-700 underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
