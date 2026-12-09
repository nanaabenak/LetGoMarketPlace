"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { inputClassName } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export function PasswordInput({
  id,
  name,
  autoComplete,
  placeholder,
  defaultValue,
  required = true,
  minLength,
  ariaInvalid,
}: {
  id: string;
  name: string;
  autoComplete: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  minLength?: number;
  ariaInvalid?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        placeholder={placeholder}
        defaultValue={defaultValue}
        required={required}
        minLength={minLength}
        aria-invalid={ariaInvalid}
        className={cn(inputClassName, "h-11 pr-11")}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-paper hover:text-ink"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
      >
        {visible ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
