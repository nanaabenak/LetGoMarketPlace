# LetGo

A general online marketplace where people can buy, sell and give away used
items locally — electronics, furniture, cars, fashion, home goods and more.
Buyers browse listings and start a WhatsApp chat with the seller; there are no
payments, delivery or in-app chat in this MVP.

Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**,
**Tailwind CSS v4**, **PostgreSQL** and **Prisma**.

---

## Features

- **Accounts** — registration, sign-in, sign-out, password reset, optional email
  verification, profile and avatar, password change. Passwords are hashed with
  Argon2id and sessions are opaque, database-backed tokens.
- **Listings** — up to 5 photos per listing, title, description, category,
  condition, sale or free, meeting location and status
  (Available / Reserved / Sold). Server-side image type, size and count checks.
- **Marketplace** — homepage highlights, browse with search, category, type,
  condition and price filters, sorting and pagination.
- **Favourites** — save items, deduplicated per user, with a saved-items page.
- **WhatsApp contact** — the seller's number is never rendered on the page. A
  signed-in buyer clicks "Chat with seller", the server checks eligibility and
  returns a `wa.me` link with a pre-filled message. Contact is disabled for sold
  or removed listings, suspended sellers and sellers who opted out.
- **Seller dashboard** — listing statistics, status changes (mark sold, reserve,
  relist), edit and delete.
- **Buyer dashboard** — saved items and recent activity.
- **Moderation** — admin overview, reports queue, listing removal, user
  suspension/deactivation, and an append-only audit log.
- **Safety and privacy** — Zod validation on every mutation, server-side
  authorization, CSRF-resistant server actions, rate limiting, CSP and security
  headers, safe image storage keys, no public admin route and no hardcoded
  administrator password.

## Quick start (local)

### 1. Prerequisites

- Node.js 22.12+ on the Node 22 LTS line (recommended for AWS), or Node.js 24+
- PostgreSQL 14+ running locally
- npm 10+

### 2. Install dependencies

```bash
npm ci
npm run db:generate
```

The generated Prisma client is not committed. Regenerate it after installing
dependencies or changing the Prisma schema. `npm run build` does this automatically.

### 3. Create the database and role

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE letgo_app LOGIN PASSWORD 'letgo_local_dev' CREATEDB;
CREATE DATABASE letgo OWNER letgo_app;
CREATE DATABASE letgo_test OWNER letgo_app;
SQL
```

`CREATEDB` is needed only so Prisma can create a shadow database during
`prisma migrate dev`. Remove it in production (use `prisma migrate deploy`).

### 4. Configure environment variables

```bash
cp .env.example .env
```

Set `DATABASE_URL` to your local database. For the demo data, also set:

```dotenv
SEED_DEMO="true"
DEMO_PASSWORD="Demo1234!"
```

The default local upload driver writes to `./uploads`, which is git-ignored.

### 5. Apply migrations and seed

```bash
npm run db:migrate
npm run db:seed
```

The seed always creates the categories from `src/config/app.ts`. When
`SEED_DEMO=true` it also creates three demo members, thirteen listings, two saved
items and one open report. Demo accounts use the password in `DEMO_PASSWORD`:

| Account | Email |
| --- | --- |
| Alex Carter | `alex@demo.letgo.local` |
| Maria Lopez | `maria@demo.letgo.local` |
| Sam Okafor | `sam@demo.letgo.local` |

Demo listing photos live in `public/demo/` as real JPEGs sourced from Openverse
(Creative Commons); see `public/demo/CREDITS.txt` for attribution. Never seed
demo data into production.

### 6. Create an administrator

Administrators are **never** created through a public route or hardcoded
password. Use the CLI:

```bash
# Interactive (prompts for name, email, password)
npm run create-admin

# Or non-interactive
ADMIN_NAME="Platform Administrator" \
ADMIN_EMAIL="admin@your-domain.com" \
ADMIN_PASSWORD="a-long-unique-password" \
npm run create-admin
```

The script upserts the account with role `ADMIN` and prints a generated password
once if `ADMIN_PASSWORD` is not provided. Sign in and open `/admin`. Change the
password after first use.

### 7. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Generate Prisma client, build for production, and package `.next/standalone` |
| `npm start` | Run the production build |
| `npm run typecheck` | TypeScript without emitting files |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright browser tests (seeds demo data first) |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Seed categories and optional demo data |
| `npm run db:studio` | Open Prisma Studio |
| `npm run create-admin` | Create or promote an administrator |
| `npm run cleanup:uploads` | Delete orphaned local uploads (cron-friendly) |

## Testing

```bash
npm run typecheck
npm run lint
npm test          # unit tests: validation, phone/WhatsApp, filters, permissions
```

For browser tests, set `TEST_DATABASE_URL` in `.env` to the separate, disposable
`letgo_test` database created above (using the same local role), and set
`SEED_DEMO=true` and `DEMO_PASSWORD` in `.env` as shown earlier. Prepare the test database once:

```bash
# Example for the local role/database above; match the values in your .env.
DATABASE_URL=postgresql://letgo_app:letgo_local_dev@127.0.0.1:5432/letgo_test npm run db:deploy
npx playwright install --no-shell chromium
npm run test:e2e
```

Stop `npm run dev` before running E2E: Next.js 16 allows only one dev server per
project directory, and Playwright starts its own on port 3100. The E2E suite
reseeds the test database, creates a known administrator and exercises
registration, login, marketplace search, favourites, WhatsApp contact, listing
create/edit/sold/delete, admin moderation, authorization boundaries and mobile
layout. **Never point E2E tests at a production database.** Override the base URL
with `E2E_BASE_URL` and the admin password with `E2E_ADMIN_PASSWORD`.

To run the browser suite against the standalone build, start the server with
the test database, then point Playwright at it from a second terminal. Enable
`E2E_MAIL_TESTS` to include verification and password reset with the console
driver and a local SMTP capture server. No real email is sent.

```bash
npm run build
DATABASE_URL=postgresql://letgo_app:letgo_local_dev@127.0.0.1:5432/letgo_test \
  APP_URL=http://127.0.0.1:3200 COOKIE_SECURE=false EMAIL_DRIVER=console \
  REQUIRE_EMAIL_VERIFICATION=false STORAGE_DRIVER=local ALLOWED_EMAIL_DOMAINS="" \
  PORT=3200 HOSTNAME=127.0.0.1 node .next/standalone/server.js

# Second terminal: keep DATABASE_URL pointed at the regular dev DB in .env.
E2E_BASE_URL=http://127.0.0.1:3200 E2E_MAIL_TESTS=true npm run test:e2e
```

## Configuration and rebranding

Most brand-specific behaviour lives in `src/config/app.ts`: name, contact email,
brand palette, categories, limits and safety copy. Environment variables can
override the public name, contact email and base URL without rebuilding. See
`.env.example` for every supported variable.

To rebrand or re-theme the marketplace:

1. Update `appConfig` (name, palette, categories).
2. Replace `public/logo.svg` and `src/app/icon.svg`.
3. Update defaults in `.env.example` and deployment docs.
4. Re-run `npm run db:seed` so category rows match the config.

The current theme uses a **black & gold** palette (dark neutral brand scale with
a gold accent) defined in `src/config/app.ts` and `src/app/globals.css`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — data model, request flows, security.
- [AWS student workshop](deploy/README.md) — create AWS resources in the Console
  and deploy LetGo with scripts over Session Manager.
- [Manual AWS deployment](docs/AWS_DEPLOYMENT.md) — the detailed EC2, RDS,
  S3, CloudWatch and Nginx reference.
- [Deployment changes](docs/DEPLOYMENT_CHANGES.md) — what the LetGo rebrand
  changes for deployment (names, env vars, cookies).
- [Dependency remediation](docs/DEPENDENCY_SECURITY.md) — patched versions,
  verification results, and rollout changes.
- [User guide](docs/USER_GUIDE.md) — buyer, seller and administrator walkthrough.

## Deployment summary

The production target is a single EC2 instance running the Next.js standalone
server behind Nginx, an RDS PostgreSQL instance, S3 for images and CloudWatch for
logs and alarms. The full walkthrough — including IAM, TLS, backups and updates —
is in [docs/AWS_DEPLOYMENT.md](docs/AWS_DEPLOYMENT.md). The rebrand does not
change the infrastructure; see [docs/DEPLOYMENT_CHANGES.md](docs/DEPLOYMENT_CHANGES.md)
for the handful of name/variable differences.

## Out of scope for the MVP

Payments, escrow, delivery, in-app chat, swaps, lending, auctions,
subscriptions, AI recommendations and native mobile apps. WhatsApp is the only
contact channel; the platform never processes money.

## Licence

Add a licence appropriate to your project before publishing publicly.
