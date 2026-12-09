import Link from "next/link";
import { cn } from "@/lib/utils";

type Tone = "info" | "success" | "error" | "warning";

const tones: Record<Tone, string> = {
  info: "border-brand-200 bg-brand-50 text-brand-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  error: "border-red-200 bg-red-50 text-red-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
};

export function Alert({
  tone = "info",
  title,
  children,
  actionHref,
  actionLabel,
  className,
}: {
  tone?: Tone;
  title?: string;
  children: React.ReactNode;
  actionHref?: string;
  actionLabel?: string;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone], className)}
    >
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      <div className="leading-relaxed">{children}</div>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="mt-2 inline-block font-semibold underline underline-offset-2"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
