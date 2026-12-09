"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Home,
  Plus,
  Search,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const entries = [
    { href: "/", label: "Home", icon: Home },
    { href: "/listings", label: "Browse", icon: Search },
    { href: "/dashboard/favourites", label: "Saved", icon: Bookmark },
    {
      href: signedIn ? "/profile" : "/login",
      label: signedIn ? "Account" : "Sign in",
      icon: UserIcon,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2">
        {entries.slice(0, 2).map((item) => (
          <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
        <Link
          href={signedIn ? "/listings/new" : "/login?next=%2Flistings%2Fnew"}
          className="-mt-5 flex flex-col items-center gap-1 pb-2"
          aria-label="Create a listing"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-900/20 ring-4 ring-paper">
            <Plus className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold text-brand-700">Sell</span>
        </Link>
        {entries.slice(2).map((item) => (
          <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} />
        ))}
      </div>
    </nav>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition",
        active ? "text-brand-700" : "text-muted hover:text-ink",
      )}
    >
      <Icon className={cn("h-5 w-5", active && "stroke-[2.4]")} aria-hidden="true" />
      {label}
    </Link>
  );
}
