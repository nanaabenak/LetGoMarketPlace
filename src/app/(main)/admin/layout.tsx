import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Administration
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Moderation console
          </h1>
          <p className="mt-1 text-sm text-muted">
            Signed in as {admin.name}. Every moderation action is recorded in the
            audit log.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <AdminNav />
      </div>

      <div className="mt-6">{children}</div>
    </div>
  );
}
