"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { appConfig } from "@/config/app";
import { buttonVariants } from "@/components/ui/button";

export function ShareButton({
  title,
  url,
}: {
  title: string;
  url: string;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title, url, text: `Check out "${title}" on ${appConfig.name}.` });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // User dismissed the share sheet or clipboard permission was denied.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className={buttonVariants({ variant: "outline", size: "sm", className: "gap-1.5" })}
    >
      {copied ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Share2 className="h-4 w-4" aria-hidden="true" />
      )}
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
