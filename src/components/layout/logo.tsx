import Link from "next/link";
import { appConfig } from "@/config/app";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  textClassName,
  showText = true,
  href = "/",
}: {
  className?: string;
  textClassName?: string;
  showText?: boolean;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label={`${appConfig.name} home`}
    >
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-[10px] bg-brand-600 shadow-sm transition-transform group-hover:-rotate-3">
        <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
          <path
            d="M17 25.5h26l-5.5-5.5"
            stroke="#ffffff"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M47 38.5H21l5.5 5.5"
            stroke="#c9a227"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </span>
      {showText ? (
        <span
          className={cn(
            "font-display text-[17px] font-extrabold tracking-tight text-ink",
            textClassName,
          )}
        >
          {appConfig.name}
        </span>
      ) : null}
    </Link>
  );
}
