"use client";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ConfirmSubmitButton({
  message,
  children,
  variant = "dangerOutline",
  size = "sm",
  className,
}: {
  message: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "dangerOutline" | "accent";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={cn(buttonVariants({ variant, size }), className)}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
