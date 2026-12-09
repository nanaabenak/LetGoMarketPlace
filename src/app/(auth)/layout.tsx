import Link from "next/link";
import {
  BookOpen,
  Gift,
  Lock,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { appConfig } from "@/config/app";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Logo />
          <Link
            href="/"
            className="text-sm font-semibold text-muted transition hover:text-ink"
          >
            Back to marketplace
          </Link>
        </header>

        <main
          id="main"
          className="flex flex-1 items-center justify-center px-5 pb-12 pt-2 sm:px-8"
        >
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>

      <aside className="relative hidden overflow-hidden bg-brand-900 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-70">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-700/60 blur-2xl" />
          <div className="absolute -bottom-32 -left-10 h-96 w-96 rounded-full bg-brand-800/80 blur-2xl" />
          <div className="absolute inset-0 hero-grid opacity-[0.35]" />
        </div>

        <div className="relative z-10 flex items-center gap-2 px-12 pt-12">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/10 ring-1 ring-white/20">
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
                stroke="#f0a733"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </svg>
          </span>
          <span className="font-display text-lg font-bold text-white">
            {appConfig.name}
          </span>
        </div>

        <div className="relative z-10 px-12">
          <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-brand-300">
            {appConfig.institutionShort} campus marketplace
          </p>
          <h2 className="mt-4 max-w-md font-display text-4xl font-extrabold leading-[1.1] text-white">
            Sell what you don&apos;t need. Find what you do.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-brand-100/90">
            {appConfig.description}
          </p>

          <ul className="mt-8 space-y-4">
            {[
              {
                icon: BookOpen,
                title: "Textbooks & study materials",
                text: "Pass on course books and revision notes at student-friendly prices.",
              },
              {
                icon: Gift,
                title: "Free giveaways",
                text: "Offer useful items for free to students who need them most.",
              },
              {
                icon: MessageCircle,
                title: "Simple WhatsApp contact",
                text: "No in-app chat to manage. Agree details on WhatsApp and meet on campus.",
              },
            ].map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-200 ring-1 ring-white/10">
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 max-w-xs text-xs leading-relaxed text-brand-200/80">
                    {item.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 m-12 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
          <p className="flex items-center gap-2 text-xs font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-brand-300" aria-hidden="true" />
            Built around trust and privacy
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-brand-200/75">
            Passwords are hashed, sessions are stored securely, and seller WhatsApp
            numbers are never shown publicly. Meet in public campus spaces and inspect
            items before paying.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-brand-300/80">
            <Lock className="h-3 w-3" aria-hidden="true" />
            {appConfig.supportNote}
          </p>
        </div>
      </aside>
    </div>
  );
}
