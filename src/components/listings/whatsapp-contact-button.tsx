"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WhatsAppContactButton({
  listingId,
  canContact,
  unavailableReason,
  signedIn,
}: {
  listingId: string;
  canContact: boolean;
  unavailableReason?: string;
  signedIn: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleClick() {
    if (!canContact || loading) return;
    setError(null);

    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/listings/${listingId}`)}`);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/listings/${listingId}/whatsapp`, {
        method: "POST",
        headers: { Accept: "application/json" },
      });

      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/listings/${listingId}`)}`);
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };

      if (!response.ok || !data.url) {
        setError(data.error ?? "Could not open WhatsApp. Please try again.");
        return;
      }

      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!canContact) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          disabled
          className={cn(buttonVariants({ variant: "outline", className: "w-full cursor-not-allowed opacity-60" }))}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          WhatsApp unavailable
        </button>
        <p className="text-xs leading-relaxed text-muted">
          {unavailableReason ??
            "The seller has not enabled WhatsApp contact for this listing."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={cn(
          buttonVariants({ className: "w-full bg-[#128c4a] hover:bg-[#0f7a40]" }),
        )}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
        )}
        {loading ? "Opening WhatsApp…" : "Chat with seller on WhatsApp"}
      </button>
      {error ? (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : null}
      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        A pre-filled message opens in WhatsApp. Your phone number is only shared
        after you send a message.
      </p>
    </div>
  );
}
