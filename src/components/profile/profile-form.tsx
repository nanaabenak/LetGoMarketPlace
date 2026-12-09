"use client";

import { useActionState } from "react";
import { MessageCircle } from "lucide-react";
import { updateProfileAction } from "@/actions/profile";
import { initialFormState, firstFieldError } from "@/lib/forms";
import { appConfig } from "@/config/app";
import { Alert } from "@/components/ui/alert";
import { Checkbox, Field, inputClassName } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { cn } from "@/lib/utils";

export function ProfileForm({
  user,
}: {
  user: {
    name: string;
    institution: string | null;
    whatsappNumber: string | null;
    whatsappContactEnabled: boolean;
    whatsappConsentAt: string | null;
    avatarKey: string | null;
    avatarUrl: string | null;
  };
}) {
  const [state, formAction] = useActionState(updateProfileAction, initialFormState);

  return (
    <form action={formAction} className="space-y-5">
      {state.status === "error" && state.message ? (
        <Alert tone="error">{state.message}</Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert tone="success">{state.message}</Alert>
      ) : null}

      <div>
        <p className="mb-2 text-[13px] font-semibold text-ink">Profile photo</p>
        <AvatarUploader
          name={user.name}
          initialKey={user.avatarKey}
          initialUrl={user.avatarUrl}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Full name"
          htmlFor="profile-name"
          required
          error={firstFieldError(state, "name")}
        >
          <input
            id="profile-name"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            defaultValue={user.name}
            className={cn(inputClassName, "h-11")}
            aria-invalid={Boolean(firstFieldError(state, "name"))}
          />
        </Field>

        <Field
          label="Institution"
          htmlFor="profile-institution"
          error={firstFieldError(state, "institution")}
        >
          <input
            id="profile-institution"
            name="institution"
            type="text"
            maxLength={160}
            defaultValue={user.institution ?? appConfig.institution}
            className={cn(inputClassName, "h-11")}
            aria-invalid={Boolean(firstFieldError(state, "institution"))}
          />
        </Field>
      </div>

      <fieldset className="rounded-xl border border-line bg-paper/50 p-4">
        <legend className="px-1 text-[13px] font-semibold text-ink">
          WhatsApp seller contact
        </legend>
        <div className="space-y-3">
          <Field
            label="WhatsApp number"
            htmlFor="profile-whatsapp"
            error={firstFieldError(state, "whatsappNumber")}
            hint="Ghana format: 024 412 3456. International numbers need a country code."
          >
            <div className="relative">
              <MessageCircle
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="profile-whatsapp"
                name="whatsappNumber"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                defaultValue={user.whatsappNumber ?? ""}
                placeholder="024 412 3456"
                className={cn(inputClassName, "h-11 pl-9")}
                aria-invalid={Boolean(firstFieldError(state, "whatsappNumber"))}
              />
            </div>
          </Field>

          <Checkbox
            id="profile-whatsapp-enabled"
            name="whatsappContactEnabled"
            defaultChecked={user.whatsappContactEnabled}
            label="Allow buyers to contact me on WhatsApp"
            description="Your number is never displayed on your public profile or listing pages. It is only revealed when a buyer starts a WhatsApp chat with you."
          />

          <Checkbox
            id="profile-whatsapp-consent"
            name="whatsappConsent"
            defaultChecked={Boolean(user.whatsappConsentAt)}
            label="I consent to buyers contacting me about my listings on WhatsApp"
            description="Required when contact is enabled. You can withdraw consent at any time by turning contact off."
          />
        </div>
      </fieldset>

      <SubmitButton pendingText="Saving profile…">Save profile</SubmitButton>
    </form>
  );
}
