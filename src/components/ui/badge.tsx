import { cn } from "@/lib/utils";

type Tone =
  | "neutral"
  | "brand"
  | "amber"
  | "green"
  | "red"
  | "outline"
  | "dark";

const tones: Record<Tone, string> = {
  neutral: "bg-paper text-muted border-line",
  brand: "bg-brand-50 text-brand-800 border-brand-100",
  amber: "bg-accent-soft text-accent-strong border-amber-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  red: "bg-red-50 text-red-700 border-red-200",
  outline: "bg-white/90 text-ink border-line",
  dark: "bg-ink text-white border-ink",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
