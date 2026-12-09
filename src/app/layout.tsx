import type { Metadata, Viewport } from "next";
import { appConfig } from "@/config/app";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${appConfig.name} — Campus marketplace`,
    template: `%s · ${appConfig.name}`,
  },
  description: appConfig.description,
  applicationName: appConfig.name,
  keywords: [
    "campus marketplace",
    "student marketplace",
    appConfig.institutionShort,
    "textbooks",
    "free items",
    "Ghana",
  ],
  openGraph: {
    title: `${appConfig.name} — ${appConfig.tagline}`,
    description: appConfig.description,
    siteName: appConfig.name,
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: appConfig.brand[700],
  width: "device-width",
  initialScale: 1,
};

function brandCss() {
  return `:root{${Object.entries(appConfig.brand)
    .map(([shade, value]) => `--brand-${shade}:${value};`)
    .join("")}}`;
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <style dangerouslySetInnerHTML={{ __html: brandCss() }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
