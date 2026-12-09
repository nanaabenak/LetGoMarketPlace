import type { Metadata } from "next";
import Link from "next/link";
import { requireGuest, safeNextPath } from "@/lib/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Sign in" };

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  await requireGuest();
  const params = await searchParams;
  const nextValue = Array.isArray(params.next) ? params.next[0] : params.next;
  const next = nextValue ? safeNextPath(nextValue, "") : "";
  const reset = params.reset === "1";
  const verified = params.verified === "1";

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to your account"
      description="Pick up where you left off — manage listings, saved items and messages."
      footer={
        <p className="text-center text-sm text-muted">
          New here?{" "}
          <Link
            href="/register"
            className="font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            Create a student account
          </Link>
        </p>
      }
    >
      <div className="space-y-4">
        {reset ? (
          <Alert tone="success">
            Your password has been updated. Sign in with your new password.
          </Alert>
        ) : null}
        {verified ? (
          <Alert tone="success">
            Your email has been verified. Welcome aboard!
          </Alert>
        ) : null}
        {next && next !== "/dashboard" ? (
          <Alert tone="info">Sign in to continue to that page.</Alert>
        ) : null}
        <LoginForm next={next} />
      </div>
    </AuthShell>
  );
}
