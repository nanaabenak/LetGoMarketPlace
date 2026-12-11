# Deployment changes — UMaT Exchange → LetGo rebrand

This document summarises everything about the **LetGo** rebrand that is relevant
to deployment. **The infrastructure does not change.** The app is still the same
Next.js standalone server on EC2 + RDS (PostgreSQL) + S3 + CloudWatch behind
Nginx, exactly as described in [AWS_DEPLOYMENT.md](AWS_DEPLOYMENT.md). Only
names, defaults and a cookie value differ.

For a fresh deployment, use the [workshop guide](../deploy/README.md) or
the [manual AWS runbook](AWS_DEPLOYMENT.md), both using LetGo names. If you already have a UMaT Exchange deployment, read the
["Upgrading an existing deployment"](#upgrading-an-existing-deployment) section.

## What changed

| Concern | Before (UMaT Exchange) | After (LetGo) |
| --- | --- | --- |
| Public app name | `UMaT Exchange` | `LetGo` |
| `NEXT_PUBLIC_APP_NAME` default | `UMaT Exchange` | `LetGo` |
| `NEXT_PUBLIC_CONTACT_EMAIL` default | `exchange@umat.edu.gh` | `hello@letgomarketplace.com` |
| Suggested database name | `umat_exchange` | `letgo` |
| Suggested test database | `umat_exchange_test` | `letgo_test` |
| Session cookie name | `umat_session` | `letgo_session` |
| Currency displayed | `GH₵` (Ghana cedis) | `$` |
| Categories | Campus-specific | General marketplace |
| Demo image assets | SVG placeholders in `public/demo/` | Real JPEG photos in `public/demo/` |
| Theme palette | Green + amber | Black + gold |

None of these require new AWS resources, IAM permissions, security groups or
network changes.

## Environment variables

The only environment variables whose **recommended values** changed are cosmetic
defaults. Update them in your EC2 `.env` (or wherever you manage env):

```dotenv
NEXT_PUBLIC_APP_NAME="LetGo"
NEXT_PUBLIC_CONTACT_EMAIL="hello@letgomarketplace.com"
EMAIL_FROM="LetGo <no-reply@yourdomain.com>"
```

`DATABASE_URL`, `S3_BUCKET_NAME`, SMTP settings, `APP_URL`, etc. keep the same
meaning. The database/bucket *names* are arbitrary — you may keep existing ones.

## New / changed files that ship in a deploy

- `public/demo/*.jpg` — real demo photos (only used when `SEED_DEMO=true`; not
  seeded in production, but they are part of the build output).
- `public/logo.svg`, `src/app/icon.svg` — new black & gold brand mark.
- `src/config/app.ts`, `src/app/globals.css` — new palette and categories.

For the dependency-security update, build with Node 22.12+ on the Node 22
line. The build now packages the static assets automatically:

```bash
npm ci --include=dev
npm run build
# Ship .next/standalone, then restart the service.
```

For an existing RDS deployment, install the RDS CA bundle and update the
existing `DATABASE_URL` query parameters to
`sslmode=verify-full&sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem`
as shown in the [AWS runbook](AWS_DEPLOYMENT.md). Keep your existing endpoint,
database, and role. Prisma 7 uses a PostgreSQL driver adapter at runtime and
the release checkout's CLI for `npm run db:deploy`; there are no new schema
migrations. Keep runtime variables in the systemd `EnvironmentFile`: the build
does not ship `.env` files.

## Upgrading an existing deployment

1. **Session cookie renamed** (`umat_session` → `letgo_session`). After deploy,
   all existing users are effectively signed out and must sign in again. No data
   is lost; only the browser cookie name changed. If you want zero forced
   logouts, keep the old value by setting the cookie name back in
   `src/lib/auth/constants.ts` before building.

2. **Categories changed.** The seed upserts the new general-marketplace
   categories by slug; the old campus category slugs are **not** deleted
   automatically. Run the category seed to add the new ones:

   ```bash
   npm run db:seed    # SEED_DEMO unset/false in production
   ```

   Existing listings keep their original category rows. If you want to retire the
   old campus categories, reassign any listings off them and deactivate/delete
   those rows manually (e.g. via Prisma Studio or SQL) — there is no destructive
   automatic migration.

3. **No schema migration is required** by the rebrand itself. Continue to run
   `npm run db:deploy` as part of your normal release to apply any unrelated
   pending migrations.

4. **Currency is display-only.** Prices are stored as decimals; changing the
   symbol from `GH₵` to `$` does not touch stored values. Re-price listings if
   the currency meaning actually changed for your market.

## Rollback

Because no infrastructure or schema changed, rollback is a normal application
rollback: redeploy the previous build artifact and restart the service. If you
reverted the cookie name, users signed in under the new name will need to sign in
again once.
