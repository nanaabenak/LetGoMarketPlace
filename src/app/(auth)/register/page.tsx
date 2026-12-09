import type { Metadata } from "next";
import { requireGuest } from "@/lib/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { appConfig } from "@/config/app";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage() {
  await requireGuest();

  return (
    <AuthShell
      eyebrow={`Join ${appConfig.name}`}
      title="Create your account"
      description="Buy, sell and give away useful items in your local community. It only takes a minute."
    >
      <RegisterForm />
    </AuthShell>
  );
}
