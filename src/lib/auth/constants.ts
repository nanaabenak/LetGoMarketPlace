export const SESSION_COOKIE_NAME = "letgo_session";
export const SESSION_TTL_DAYS = 30;

/** Paths that require an authenticated user (checked in the proxy for UX). */
export const PROTECTED_PATH_PREFIXES = [
  "/dashboard",
  "/seller",
  "/profile",
  "/admin",
  "/listings/new",
  "/listings/favourites",
];

/** Paths that authenticated users should not see (login/register). */
export const AUTH_PATH_PREFIXES = ["/login", "/register", "/forgot-password"];
