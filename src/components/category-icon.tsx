import {
  Armchair,
  Baby,
  BookOpen,
  Calculator,
  Car,
  CookingPot,
  Dumbbell,
  Gamepad2,
  House,
  Laptop,
  Package,
  Pencil,
  Shirt,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  BookOpen,
  Laptop,
  Calculator,
  Armchair,
  Shirt,
  CookingPot,
  Dumbbell,
  Pencil,
  Package,
  Smartphone,
  House,
  Car,
  Gamepad2,
  Baby,
};

export function CategoryIcon({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
}) {
  const Icon = (name && ICONS[name]) || Package;
  return <Icon className={cn("h-5 w-5", className)} aria-hidden="true" />;
}
