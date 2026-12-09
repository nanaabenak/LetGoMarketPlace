import { cn } from "@/lib/utils";

type Variant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "dangerOutline"
  | "accent";

type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800",
  secondary:
    "bg-brand-50 text-brand-800 border border-brand-100 hover:bg-brand-100",
  outline:
    "bg-white text-ink border border-line shadow-sm hover:bg-paper hover:border-ink/20",
  ghost: "text-ink hover:bg-ink/5",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
  dangerOutline:
    "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  accent: "bg-accent text-brand-950 shadow-sm hover:bg-[#e69b26]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-11 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2 rounded-xl",
  icon: "h-10 w-10 rounded-full",
};

export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}) {
  return cn(
    "inline-flex select-none items-center justify-center font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}
