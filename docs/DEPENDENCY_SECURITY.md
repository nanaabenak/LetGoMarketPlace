# LetGo dependency remediation

## Versions and decisions

- **Zod:** `3.25.76` → `4.6.7`. Migrated to the Zod 4 error and email APIs,
  retained the existing form messages, and added bounds for parsing listing
  image keys, tokens and form fields. Added validation regression tests.
- **Nodemailer:** `7.0.13` → `10.6.6`; removed `@types/nodemailer@7.0.12`
  because the package now ships declarations. Reviewed the intervening major
  releases: this app uses neither Nodemailer's DNS error codes nor its URL-based
  attachment fetching, and Node 22 meets the new runtime floor. The console and
  SMTP drivers remain available. Mail uses server-owned transport settings and
  templates, a single validated recipient, and no raw MIME input, file or URL
  access.
- **Prisma:** `prisma`, `@prisma/client` and `@prisma/config`: `6.19.3` →
  `7.10.1`; added `@prisma/adapter-pg@7.10.1`, which brings in `pg@8.23.1`.
  This is a matched stable release; no release candidate or unrelated package
  upgrade was needed.
- **Prisma transitives:** `deepmerge-ts` `7.1.5` → `8.0.2` and Effect
  `3.21.0` → `3.22.6`, addressing `GHSA-ggr8-5vv4-36mx` and
  `GHSA-7589-6fvf-x4pw`. npm's production dependency tree includes the CLI
  through the client's optional peer dependency, even though the CLI is not in
  the standalone runtime. An Effect-only override on Prisma 6 would leave
  `deepmerge-ts` vulnerable, and no patched Prisma 6 release was available.
  Prisma 7.10.1 resolves `deepmerge-ts`, but its config package still pins
  Effect `3.20.0`. The override is limited to `@prisma/config@7.10.1`; generation,
  migration, schema diff and seeding exercised that exact pair. Remove the
  override when a matched Prisma release pulls in a patched Effect version,
  then repeat those checks and both audits.

## Database and AWS deployment

`prisma.config.ts` owns CLI configuration and seeding. The app, scripts and
browser tests use the shared PostgreSQL adapter in `src/lib/prisma-client.ts`.
The existing trigram index definitions are declared in `prisma/schema.prisma`
so Prisma 7 does not report them for removal. No database changes or new SQL
migrations are needed.

Use Node 22.12+ on the Node 22 line. Install the AWS RDS CA bundle and use
`sslmode=verify-full&sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem` in the
server's `DATABASE_URL`, keeping the existing RDS DNS endpoint, database, and
role. On Linux the CLI uses the full bundle through OpenSSL; the runtime
adapter loads it from the connection string. Build and migrate in the release
checkout (`npm ci --include=dev`, `npm run build`, `npm run db:deploy`). The
build packages static assets and removes copied `.env` files; the standalone
server still receives runtime settings from the systemd `EnvironmentFile`.
No AWS resource or IAM changes are required. See the
[AWS runbook](AWS_DEPLOYMENT.md#phase-6--deploy-the-application) for rollout
steps.

## Modified files

- Dependency manifests: `package.json`, `package-lock.json`.
- Zod: `src/lib/validation/schemas.ts`, the auth, listing, profile and report
  actions, and `tests/unit/validation.test.ts`.
- Email: `src/lib/email.ts` and `tests/e2e/email.spec.ts`.
- Prisma: `prisma.config.ts`, `prisma/schema.prisma`, `prisma/seed.ts`,
  `src/lib/prisma-client.ts`, `src/lib/db.ts`, generated-client imports in
  actions and library helpers, admin and upload-cleanup scripts, and generated
  output ignores in `.gitignore` and `eslint.config.mjs`.
- Test setup: `playwright.config.ts`, `tests/e2e/global-setup.ts`, test
  helpers, and the admin, marketplace and responsive browser specs.
- Deployment: `scripts/prepare-standalone.mjs`, `.env.example`, `README.md`,
  and the AWS and deployment-change docs.

Run `git diff --name-status main...fix/dependency-security` for the full list.

## Verification

- Node `22.24.0`: clean `npm ci`, Prisma generation, ESLint, TypeScript, 60 unit
  tests and the production build passed.
- Disposable PostgreSQL `18.6`: the database migrated and seeded with Prisma
  6 had no pending migrations under Prisma 7. The two migration checksums and
  row counts were unchanged. Both migrations and the seed ran on an empty
  database. The schema diff was empty. Admin creation and the upload-cleanup
  dry run passed.
- Migration and runtime clients accepted a trusted multi-certificate bundle
  and rejected both an untrusted CA and a hostname mismatch. The runtime
  connection reported TLS enabled.
- The standalone artifact ran outside the checkout, served `/api/health`, a
  demo JPEG and generated CSS, and did not contain `.env`, `.env.production`,
  or Prisma CLI/config packages.
- All 23 Chromium end-to-end tests passed: registration, login and sessions,
  admin moderation, listing lifecycle, favourites, search, WhatsApp and mobile
  navigation. Both console and loopback SMTP cases verified email and password
  reset, rejected sign-in before verification and reset-token reuse, and
  confirmed that a password reset revoked the old session.
- **Audits:** `npm audit` and `npm audit --omit=dev` each went from six
  high-severity package entries to zero known vulnerabilities.

## Remaining risks and scope

There are no unresolved findings from the npm audits. The local database
checks used PostgreSQL 18.6, not the runbook's RDS PostgreSQL 16 target. Real
RDS, EC2 and production SMTP were not contacted. Verify the AWS health endpoint
and normal SMTP delivery with the configured provider during the reviewed
rollout.
