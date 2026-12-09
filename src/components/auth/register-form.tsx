"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MessageCircle } from "lucide-react";
import { registerAction } from "@/actions/auth";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { Alert } from "@/components/ui/alert";
import { Checkbox, Field, inputClassName } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { PasswordInput } from "./password-input";
import { cn } from "@/lib/utils";

export function RegisterForm() {
  const [state, formAction] = useActionState(registerAction, initialFormState);

  return (
    <form action={formAction} className="space-y-4">
      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Full name"
          htmlFor="name"
          required
          error={firstFieldError(state, "name")}
          className="sm:col-span-2"
        >
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            placeholder="e.g. Alex Carter"
            className={cn(inputClassName, "h-11")}
            aria-invalid={Boolean(firstFieldError(state, "name"))}
          />
        </Field>

        <Field
          label="Email address"
          htmlFor="email"
          required
          error={firstFieldError(state, "email")}
          hint="Use an address you check regularly."
          className="sm:col-span-2"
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

        <Field
          label="Location"
          htmlFor="institution"
          error={firstFieldError(state, "institution")}
          hint="Your city or area, so buyers know roughly where you are."
          className="sm:col-span-2"
        >
          <input
            id="institution"
            name="institution"
            type="text"
            placeholder="e.g. Brooklyn, NY"
            maxLength={160}
            className={cn(inputClassName, "h-11")}
            aria-invalid={Boolean(firstFieldError(state, "institution"))}
          />
        </Field>

        <Field
          label="Password"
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
            placeholder="Create a password"
            ariaInvalid={Boolean(firstFieldError(state, "password"))}
          />
        </Field>

        <Field
          label="Confirm password"
          htmlFor="confirmPassword"
          required
          error={firstFieldError(state, "confirmPassword")}
        >
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat your password"
            ariaInvalid={Boolean(firstFieldError(state, "confirmPassword"))}
          />
        </Field>
      </div>

      <fieldset className="rounded-xl border border-line bg-paper/50 p-4">
        <legend className="px-1 text-[13px] font-semibold text-ink">
          WhatsApp contact (optional)
        </legend>
        <p className="mb-3 text-xs leading-relaxed text-muted">
          Buyers contact sellers through WhatsApp. Your number is never shown publicly;
          it is only revealed when you choose to reply to a buyer.
        </p>

        <Field
          label="WhatsApp number"
          htmlFor="whatsappNumber"
          error={firstFieldError(state, "whatsappNumber")}
          hint="Use international format with a country code, e.g. +1 415 555 0101."
        >
          <div className="relative">
            <MessageCircle
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="whatsappNumber"
              name="whatsappNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+1 415 555 0101"
              className={cn(inputClassName, "h-11 pl-9")}
              aria-invalid={Boolean(firstFieldError(state, "whatsappNumber"))}
            />
          </div>
        </Field>

        <div className="mt-3 space-y-3">
          <Checkbox
            id="whatsappContactEnabled"
            name="whatsappContactEnabled"
            label="Let buyers contact me on WhatsApp"
            description="You can turn this off at any time in your profile."
          />
          <Checkbox
            id="whatsappConsent"
            name="whatsappConsent"
            label="I consent to buyers contacting me on WhatsApp about my listings"
            description="Required if you enable WhatsApp contact. When a buyer starts a chat, that buyer will see your WhatsApp number — this is how WhatsApp works."
          />
        </div>
      </fieldset>

      <p className="text-xs leading-relaxed text-muted">
        By creating an account you agree to keep listings honest and to follow the
        marketplace safety guidance. You can delete your listings at any time.
      </p>

      <SubmitButton size="lg" className="w-full" pendingText="Creating account…">
        Create account
      </SubmitButton>

      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-700 underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
