"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2 } from "lucide-react";
import { toggleFavouriteAction } from "@/actions/favourites";
import { cn } from "@/lib/utils";

export function FavouriteButton({
  listingId,
  initialFavourite,
  returnTo,
  className,
  withLabel = false,
}: {
  listingId: string;
  initialFavourite: boolean;
  returnTo: string;
  className?: string;
  withLabel?: boolean;
}) {
  const [favourited, setFavourited] = useState(initialFavourite);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function toggle() {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      const result = await toggleFavouriteAction(listingId, returnTo);
      if (result.requiresAuth) {
        router.push(`/login?next=${encodeURIComponent(returnTo)}`);
        return;
      }
      if (!result.ok) {
        setError(result.error ?? "Could not update saved items.");
        return;
      }
      setFavourited(Boolean(result.favourited));
      router.refresh();
    });
  }

  return (
    <div className={cn("flex flex-col items-end gap-1", className)}>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={favourited}
        aria-label={favourited ? "Remove from saved items" : "Save this item"}
        title={favourited ? "Remove from saved" : "Save this item"}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-full border transition",
          withLabel
            ? "h-11 w-full px-4 text-sm font-semibold"
            : "h-9 w-9 shadow-sm backdrop-blur",
          favourited
            ? "border-red-200 bg-red-50 text-red-600"
            : "border-line bg-white/95 text-ink hover:border-red-200 hover:text-red-500",
          pending && "opacity-70",
        )}
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Heart
            className={cn("h-4 w-4", favourited && "fill-current")}
            aria-hidden="true"
          />
        )}
        {withLabel ? (
          <span>{favourited ? "Saved" : "Save item"}</span>
        ) : null}
      </button>
      {error ? (
        <p className="max-w-44 text-right text-[11px] text-red-600" role="status">
          {error}
        </p>
      ) : null}
    </div>
  );
}
