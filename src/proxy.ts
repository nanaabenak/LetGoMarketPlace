import { NextResponse, type NextRequest } from "next/server";

/**
 * Request proxy (Next.js 16 replacement for middleware).
 *
 * Adds a nonce-based Content-Security-Policy in production.
 * Next.js reads the nonce from the forwarded request CSP
 * header and applies it to framework-generated scripts
 * during dynamic rendering.
 *
 * In development the policy is relaxed to allow HMR.
 * Insecure requests are upgraded only for HTTPS deployments.
 */
export function proxy(request: NextRequest) {
  const isDev = process.env.NODE_ENV !== "production";
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");

  const scriptSrc = isDev
    ? "'self' 'unsafe-eval' 'unsafe-inline'"
    : `'self' 'nonce-${nonce}'`;

  const connectSrc = isDev
    ? "'self' ws: wss: http: https:"
    : "'self'";

  const csp = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    // Only upgrade insecure requests when the application
    // is configured to use HTTPS. This also supports
    // HTTP-only deployments during infrastructure workshops.
    ...(!isDev && process.env.APP_URL?.startsWith("https://")
    ? ["upgrade-insecure-requests"]
    : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.headers.set("Content-Security-Policy", csp);
  if (!isDev && request.nextUrl.protocol === "https:") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Skip static assets, uploaded media and image optimisation so the CSP is
     * only applied to documents and route handlers.
     */
    "/((?!_next/static|_next/image|fonts/|demo/|favicon.ico|icon.svg|logo.svg|media/).*)",
  ],
};
