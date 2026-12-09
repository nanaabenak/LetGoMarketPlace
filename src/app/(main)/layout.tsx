import { getCurrentUser } from "@/lib/auth/session";
import { resolveAvatarUrl } from "@/lib/users";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const headerUser = user
    ? {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: await resolveAvatarUrl(user.profileImageUrl),
      }
    : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold text-ink shadow-lg focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <SiteHeader user={headerUser} />
      <main id="main" className="flex-1 pb-16 md:pb-0">
        {children}
      </main>
      <div className="pb-14 md:pb-0">
        <SiteFooter />
      </div>
    </div>
  );
}
