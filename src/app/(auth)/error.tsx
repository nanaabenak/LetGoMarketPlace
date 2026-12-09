"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function AuthError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-md text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </span>
      <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-ink">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        We could not complete that request. Please try again.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={reset} className={buttonVariants()}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back to marketplace
        </Link>
      </div>
    </div>
  );
}
