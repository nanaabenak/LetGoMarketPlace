# Architecture

This document explains how UMaT Exchange is put together, where security
boundaries sit, and why the main design decisions were made.

## 1. System overview

```
Browser (React 19 / Next.js App Router)
        │  HTML + RSC payload, server actions, JSON API
        ▼
Next.js server (Node.js)
  ├─ Server Components and server actions
  ├─ Route handlers: /api/uploads, /api/listings/:id/whatsapp, /api/health, /media/*
  ├─ Prisma ORM ───────────────► PostgreSQL
  ├─ Storage abstraction ──────► local ./uploads  or  Amazon S3
  └─ Email abstraction ────────► console log  or  SMTP
```

There is no separate backend: mutations are Next.js server actions and the few
binary/HTTP endpoints are route handlers. Everything runs as one deployable
Node.js process, which keeps the MVP small enough to operate on one EC2
instance.

## 2. Directory map

| Path | Responsibility |
| --- | --- |
| `src/app/(main)` | Public marketplace, dashboards, seller/profile/admin pages |
| `src/app/(auth)` | Sign-in, registration, password reset, verification |
| `src/app/api` | Upload, WhatsApp contact and health route handlers |
| `src/app/media` | Serves locally stored uploads via the storage abstraction |
| `src/actions` | Server actions grouped by domain (auth, listings, admin, ...) |
| `src/lib` | Env, db, auth, storage, validation, queries, rate limits, permissions |
| `src/components` | UI primitives and feature components |
| `src/config/app.ts` | Branding, institution, categories, limits — the rebranding hub |
| `prisma/schema.prisma` | Source of truth for the database |
| `prisma/migrations` | SQL migrations, including constraints Prisma cannot express |

## 3. Data model

```
User ──< Session
 │  ├──< PasswordResetToken
 │  ├──< EmailVerificationToken
 │  ├──< Listing ──< ListingImage
 │  │        ├──< Favourite >── User
 │  │        └──< Report    >── User (reporter)
 │  ├──< Favourite
 │  └──< Report (reporter / reviewer)
Category ──< Listing
AuditLog >── User (actor, optional)
```

Key models:

- **User** — name, unique lowercase email, Argon2id password hash, optional
  WhatsApp number/consent, avatar key, institution, role (`USER`/`ADMIN`),
  account status (`ACTIVE`/`SUSPENDED`/`DEACTIVATED`) and verification time.
- **Session** — SHA-256 hash of a random 32-byte token, expiry (30 days),
  optional user agent/IP. The raw token exists only in the browser cookie.
- **Listing** — seller, category, title, description, type (`SALE`/`FREE`),
  `Decimal(10,2)` price, condition, collection location, status
  (`AVAILABLE`/`RESERVED`/`SOLD`/`REMOVED`), view count and `deletedAt`.
- **ListingImage** — opaque `storageKey` (unique), optional external URL for
  seeded placeholders, display order. Images are never stored in PostgreSQL.
- **Favourite** — unique `(userId, listingId)` pair.
- **Report** — reason, free-text description, status, reviewer and review note.
  A partial unique index allows only one `OPEN` report per reporter per listing.
- **AuditLog** — actor, action, target and metadata JSON, used for moderation and
  authentication events.

Database-level constraints complement Zod:

- `Listing_price_by_type_check`: `SALE` requires a price `> 0`; `FREE` requires
  `price IS NULL`. The application therefore always writes `null` for free items.
- `Listing_price_range_check`: price is between 0 and 1,000,000.
- `Report_open_per_reporter_listing_key`: prevents duplicate open reports.
- GIN trigram indexes on `Listing.title` and `Listing.description` keep
  case-insensitive search fast.

## 4. Authentication and sessions

The app uses a custom, database-backed session system rather than a framework
auth library.

1. `registerAction` validates input with Zod, normalises the email, hashes the
   password with Argon2id (19 MiB, 2 iterations, 1 lane, 32-byte output) and
   creates the user.
2. `loginAction` verifies the password. For unknown emails it still performs a
   dummy Argon2 verification to reduce timing-based enumeration.
3. On success a 32-byte random token is generated. Only its SHA-256 hash is
   stored in `Session`; the raw token goes into the httpOnly, SameSite=Lax
   cookie `umat_session` (Secure when `APP_URL` is HTTPS).
4. `getCurrentUser()` reads the cookie, hashes it, joins the session to the user
   and rejects expired sessions or non-active accounts. `requireUser()` redirects
   to `/login?next=...`; `requireAdmin()` calls `notFound()` for non-admins so
   the admin surface is not discoverable.
5. Logout deletes the session row. Password changes delete every other session.
   Suspending or deactivating a user deletes their sessions immediately.
6. Password reset and email verification use single-use, hashed, time-limited
   tokens. Email delivery is pluggable (`console` in development, SMTP in
   production). Verification can be required with `REQUIRE_EMAIL_VERIFICATION`.

Why opaque sessions? They allow immediate revocation, account suspension and a
clear authorization story without introducing a JWT secret or a third-party auth
dependency.

## 5. Authorization

Authorization is always enforced on the server; hiding a button is never the
control.

- `canManageListing(viewer, listing)` — owner or administrator.
- `canContactSeller(listing)` — listing must be available/reserved, seller active,
  WhatsApp enabled, number present.
- `isListingPubliclyVisible(listing)` — not deleted, available/reserved, active
  seller.
- Browse excludes `SOLD`, `REMOVED`, deleted listings and non-active sellers.
  Direct links to sold listings still render, with contact disabled, so buyers
  understand why an item disappeared.
- Every admin action re-checks the role server-side and writes an `AuditLog`
  entry. Admin pages additionally call `requireAdmin()` in the layout.

## 6. Images

Uploads flow through `POST /api/uploads` (route handlers avoid server-action body
size limits):

1. Require an authenticated, active user.
2. Enforce count and per-file size limits from `appConfig`.
3. Detect the real MIME type from magic bytes — the client-provided content type
   is not trusted. Only JPEG, PNG and WebP are accepted.
4. Generate the key server-side: `listings/<userId>/<uuid>.<ext>` or
   `avatars/<userId>/<uuid>.<ext>`. A user cannot reference another user's
   prefix, and listing forms may only submit keys under their own prefix.
5. Store through the `StorageProvider` interface; the database stores only the
   opaque key.

`StorageProvider` has two implementations:

- **local** — writes under `LOCAL_UPLOAD_DIR`, served by `/media/[...key]` with a
  strict key regex and path traversal checks.
- **s3** — `PutObject`/`HeadObject`/`DeleteObject`, with either public base URL,
  presigned URLs or CloudFront. On EC2 the SDK uses the instance role; static
  keys are only for non-AWS environments.

`npm run cleanup:uploads` removes local files that are no longer referenced and
are older than 24 hours (useful after abandoned drafts). For S3, use a lifecycle
rule or a scheduled task instead.

## 7. WhatsApp contact flow

The seller's phone number is never serialised into public HTML.

1. A signed-in buyer clicks **Chat with seller on WhatsApp**.
2. The client calls `POST /api/listings/:id/whatsapp`.
3. The handler checks the session, rate limit, listing visibility and
   `canContactSeller`. It builds an editable message containing the listing title
   and absolute link and returns
   `https://wa.me/<digits>?text=<encoded message>`.
4. The browser opens that URL in a new tab. WhatsApp reveals the number only when
   the buyer actually sends a message.

This prevents scraping numbers from the marketplace while keeping the flow
frictionless for genuine buyers.

## 8. Validation, CSRF and abuse controls

- **Zod** schemas in `src/lib/validation/schemas.ts` validate every server action
  and upload request. Server actions are POST-only and tied to the origin; Next.js
  adds an Origin/Host check for actions, complementing SameSite cookies.
- **Rate limiting** is a small in-memory sliding window used for login,
  registration, password reset, reports, contact clicks and listing creation. It
  is per-process; for a multi-instance deployment move it to Redis or a database.
- **Soft delete** for listings preserves moderation history and report links.
- **Reports** are de-duplicated with a partial unique index and pre-checked to
  return a friendly message.
- **Uploads** are size-limited, count-limited, magic-byte checked and stored under
  per-user keys.

## 9. Rendering and caching

- Public listing pages are dynamic where personalization or freshness matters
  (`force-dynamic` on dashboards and admin). Read-only queries that are safe to
  cache use `unstable_cache` with tags (for example listing detail) and are
  revalidated by listing actions.
- `revalidatePath` is called after mutations for `/`, `/listings`, `/seller`,
  favourites and the affected detail page.
- Plain `<img>` is used with lazy loading. This avoids remote image configuration
  and the `sharp` dependency; S3/CloudFront already serves sized, cached files.

## 10. Security headers and CSP

`next.config.ts` sets `X-Content-Type-Options`, `X-Frame-Options`, referrer and
permissions policies. `src/proxy.ts` (Next.js 16's replacement for middleware)
adds a nonce-based Content-Security-Policy in production and a relaxed policy in
development for the HMR runtime. Images allow `https:` because production images
may come from CloudFront/S3; scripts require the per-request nonce in production.

## 11. Configuration and rebranding

`src/config/app.ts` is the single place for name, institution, tagline, contact
email, brand palette, category list and limits. The root layout injects the
palette as CSS variables at runtime, Tailwind maps those variables in
`globals.css`, and the seed script reads categories from the same config. This
means a different campus can be supported without touching page code.

## 12. Known trade-offs

- In-memory rate limiting and audit writes are per-process; scale-out needs a
  shared store.
- Email is console-logged by default; production must configure SMTP (or another
  provider) for password reset.
- Listing search uses `ILIKE` plus trigram indexes. That is appropriate for tens
  of thousands of listings, not millions.
- There is no payment or delivery tracking by design. Contact happens on
  WhatsApp, outside the platform.
- The S3 driver creates presigned URLs on demand when no public base URL is set;
  a CloudFront distribution is recommended for production caching.
