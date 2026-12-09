import "server-only";
import { appUrl } from "@/lib/env";

/**
 * Lightweight CSRF defence for route handlers: reject cross-site browser
 * requests. Server Actions have their own built-in Origin/Host checks.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser client (curl, server-to-server)

  try {
    const originHost = new URL(origin).host;
    const requestHost = new URL(request.url).host;
    let appHost = "";
    try {
      appHost = new URL(appUrl()).host;
    } catch {
      appHost = "";
    }
    return originHost === requestHost || (appHost !== "" && originHost === appHost);
  } catch {
    return false;
  }
}

export function jsonError(message: string, status: number, extra?: object) {
  return Response.json({ error: message, ...extra }, { status });
}
