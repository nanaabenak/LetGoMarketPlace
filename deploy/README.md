# LetGo Marketplace: AWS student workshop

Create the AWS resources in the Console, then use the scripts over Session
Manager. Use **new workshop resources**, not an existing deployment. This guide
does not need a domain, NAT gateway, load balancer, CloudFront, container, or
permanent AWS keys. The [manual AWS runbook](../docs/AWS_DEPLOYMENT.md) explains
the individual commands and optional production extensions.

## 1. Architecture and prerequisites

Your browser reaches Nginx on a public EC2 instance. Nginx forwards requests to
the standalone Next.js server at `127.0.0.1:3000`. Prisma connects over
certificate-verified TLS to private RDS PostgreSQL 16. The EC2 instance role
lets the application upload objects to a private S3 bucket and generate
short-lived image URLs. Session Manager provides shell access via outgoing HTTPS;
there is no SSH or public PostgreSQL port.

Choose **Ireland (`eu-west-1`)** or an available region and use it throughout.
You need a Console role that can create networking, EC2, RDS and S3 resources,
attach the EC2 role, and start a Session Manager session. In restricted student
accounts, an instructor may need to supply the IAM role. Check your lab's
allowed instance classes and budget. A burstable x86_64 instance with at least
2 GiB RAM and an encrypted 20 GiB root volume is a practical starting point for
the build; 4 GiB RAM is more comfortable. Do not assume Free Tier coverage.

## 2. AWS Console checklist

1. **VPC → Create VPC:** choose *VPC and more*. For example, use
   `10.20.0.0/16`, two Availability Zones, public and private subnets, Internet
   Gateway, **no NAT Gateway**, no VPC endpoints, and enable DNS resolution and
   DNS hostnames. Public subnets route `0.0.0.0/0` to the Internet Gateway;
   private database subnets do not have a public default route.
2. **EC2 → Security Groups:** create `letgo-marketplace-app` and
   `letgo-marketplace-db` in that VPC. For the app allow TCP 80 from the
   workshop audience's public IPs, or `0.0.0.0/0` when the whole group must
   access it. Allow TCP 443 only if doing HTTPS. For public ACME validation
   keep TCP 80 reachable from the internet. **Do not add TCP 22 or 3000.**
   Permit the instance's outbound internet access (Session Manager, Ubuntu
   packages, GitHub, npm and S3 use it), and connectivity to the DB. The DB
   security group's only app ingress is TCP 5432 from the **app security
   group**, not a public CIDR.
3. **S3 → Create bucket:** choose a unique bucket name. Leave **all Block
   Public Access** controls enabled, Object Ownership set to *Bucket owner
   enforced*, default encryption **SSE-S3**, and versioning off for this throwaway
   lab. Do not add a public bucket policy. Record the exact bucket name.
4. **IAM → Roles:** create `letgo-marketplace-ec2` with trusted entity
   **AWS service → EC2** (`ec2.amazonaws.com` allowed `sts:AssumeRole`).
   Attach the AWS-managed `AmazonSSMManagedInstanceCore`. Add an inline
   permission policy using [the S3 policy template](iam/s3-access-policy.json):
   paste its JSON and replace both `REPLACE_WITH_WORKSHOP_BUCKET` placeholders.
   `PutObject`, `GetObject` (also used for `HeadObject`), and `DeleteObject`
   apply only to `listings/*` and `avatars/*`. The application never lists the
   bucket, so it gets no `ListBucket` permission and no bucket-wide access.
5. **RDS → Subnet groups:** create `letgo-marketplace-db` with the two
   private subnets in different Availability Zones. **Create database:** choose
   PostgreSQL **16**, Single-AZ, a small allowed class, encrypted storage,
   *not publicly accessible*, that DB subnet group, and the DB security group.
   Set an initial database name `letgo` under Additional configuration and
   choose a master username and strong password. Record the **DNS endpoint**,
   master username and password securely. The app will not use the master
   credentials. A parameter group with `rds.force_ssl=1` is appropriate;
   PostgreSQL 16 on RDS enables it by default.
6. **EC2 → Launch instance:** choose Canonical **Ubuntu Server 24.04 LTS,
   64-bit x86**, the public subnet, *Auto-assign public IP: Enable*, the app
   security group, and the `letgo-marketplace-ec2` IAM instance profile in
   Advanced details. Require IMDSv2. Proceed without a key pair. Record its
   public IPv4 when running. An Elastic IP is optional; the ordinary public IP
   can change after stop/start. Both types of public IPv4 can incur charges.

Wait for RDS *Available*, EC2 status checks, and the Systems Manager node to
come online. In EC2 select the instance → **Connect → Session Manager →
Connect**. AWS Ubuntu server AMIs normally include the SSM Agent. If the tab
reports unavailable, verify the instance profile, SSM Agent, subnet internet
route, public IP, DNS, and outbound HTTPS before continuing. Use the
student's own lab instance and do not enter credentials on a shared projector
or in a session configured to log raw inputs.

## 3. Run the deployment

Use the reviewed workshop repository release. The commands below assume these
scripts are present on its default branch once published. Before publication,
use the reviewed checkout provided by the instructor. Terminals start as
`ssm-user`; switch to the Ubuntu user's writable home first.

```bash
sudo -iu ubuntu
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/nanaabenak/LetGoMarketPlace.git letgo-marketplace
cd letgo-marketplace
sudo bash deploy/workshop/01-prepare-server.sh
sudo bash deploy/workshop/02-initialize-database.sh
sudo bash deploy/workshop/03-configure-environment.sh
sudo bash deploy/workshop/04-deploy-application.sh
sudo bash deploy/workshop/05-configure-nginx.sh
sudo bash deploy/workshop/07-create-admin.sh
sudo bash deploy/workshop/08-verify-deployment.sh
```

That's **11 command lines** including entering the Ubuntu shell and cloning
(12 if you include HTTPS). Answers to interactive prompts and Console steps
aren't counted. Use a single `http://PUBLIC_IPV4` origin (no trailing slash or
port) through steps 03 and 05. Use the same DB role password in steps 02 and 03.
Never use a real or reused password for browser sign-ins on HTTP; this setup is
for disposable workshop data.

1. **Prepare:** reports Node 22.12+, npm, Nginx, the service account, and the
   installed AWS RDS CA. Uses the signed [NodeSource APT repository](https://github.com/nodesource/distributions),
   without executing a downloaded setup script. Adds 2 GiB swap only if no
   swap is active or configured, a workshop swap file doesn't already exist,
   memory is low, and disk space permits it.
2. **Initialize:** installs `pg_trgm`, creates `letgo_app` (or reuses the
   same dedicated login), grants `CONNECT` and `USAGE, CREATE` on `public`,
   then verifies login and TLS. The application role owns the objects it
   creates through Prisma. An existing login keeps its password. Use 12–128
   printable ASCII characters for the new app DB password; punctuation is safe.
3. **Configure:** writes `/etc/letgo-marketplace.env` with mode `0600`, owned
   by `letgo`. Replacing it requires confirmation and does not restart the app.
4. **Deploy:** archives the recorded Git commit, installs and audits dependencies,
   then builds and checks the standalone bundle as a release in
   `/opt/letgo-marketplace/releases/`. It builds without credentials, links
   `.env` only in the release root for Prisma, applies committed migrations and
   seeds categories with demo data disabled. Wait for the loopback health `PASS`.
5. **Nginx:** backs up the managed site (if any), validates and reloads Nginx,
   and tests the proxy with the selected Host. The Ubuntu default site is
   left intact and only answers unmatched hosts. Open `http://PUBLIC_IPV4`
   in your browser to confirm external access.
6. **Optional HTTPS:** see below. Without it, continue to 07.
7. **Admin:** runs the existing create-admin script as `letgo`. Prompts
   without echo and passes the password to the short-lived child without
   storing it in the runtime environment file. If promoting an existing account,
   it replaces that account's password after confirmation.
8. **Verify:** shows `PASS`, `FAIL`, and `SKIP` for checks on the host. A
   local Host/SNI test is not a test of the public network. S3 and browser
   workflows are verified separately.

### Environment reference

- `APP_URL`: browser origin, used for links and redirects; `COOKIE_SECURE`
  follows the scheme. `HOSTNAME` and `PORT` bind the app to `127.0.0.1:3000`.
- `DATABASE_URL`: role, encoded password, RDS DNS endpoint, database and TLS
  parameters. Both Prisma Migrate and the app verify the certificate using
  `/etc/letgo-marketplace/certs/rds-global-bundle.pem`.
- `STORAGE_DRIVER=s3`, `AWS_REGION`, `S3_BUCKET_NAME`: private image storage
  with credentials supplied by the EC2 role. Leave `S3_PUBLIC_BASE_URL` empty
  unless using an existing HTTPS image endpoint. Do not add AWS keys.
- `EMAIL_DRIVER=console` and `REQUIRE_EMAIL_VERIFICATION=false`: no actual email
  delivery, and new accounts can sign in. Links appear in the systemd journal;
  treat them as secrets. `SEED_DEMO=false` means the marketplace starts empty
  apart from its categories.

## 4. Optional HTTPS with a hostname

Use an existing domain or an instructor-provided subdomain, with a public DNS
**A record** pointing to the EC2 public IPv4. No specific DNS provider is
required. There must not be a competing AAAA record for this IPv4-only setup.
Ensure TCP 80 is reachable from the internet and TCP 443 is permitted. Then run:

```bash
sudo bash deploy/workshop/06-configure-https.sh
sudo bash deploy/workshop/08-verify-deployment.sh
```

Step 06 tests the local webroot, requests a Let's Encrypt certificate through
Certbot, and only then switches the app origin, cookies, and Nginx site.
Failed issuance restores the previous HTTP site. It checks redirect and
HTTP ACME reachability, enables the renewal timer and runs a renewal dry run
including the Nginx reload hook. If only renewal validation fails, working
HTTPS stays up; fix the message and rerun step 06. The workshop proxy omits
the upstream long-lived HSTS header and never asks for preload.

**Advanced: HTTPS without a hostname.** Let's Encrypt also issues short-lived
[IP address certificates](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability/)
(about six days). These are not supported by step 06. Use a current Certbot
client with the `shortlived` profile and IP address support, a stable public IP,
and verify renewal and reload before demonstrating. A changed public IP needs
a new certificate, and a missed renewal expires much faster than a normal
hostname certificate. The basic workshop does not need this extension.

## 5. Browser and S3 smoke test

- Open the public origin from your own network. Check that the page is styled,
  add a disposable account, sign out, and sign back in.
- As a seller, create one listing with a small JPEG or PNG; verify that the
  photo appears from its signed S3 URL. In the Console confirm the object was
  created under `listings/`; verify the bucket is still private. Optionally
  upload an avatar and confirm the `avatars/` key.
- Browse and search from another account. Mark the item sold, then delete it;
  verify the listing is no longer visible and check the object in S3 if testing
  cleanup. Successful HTTP or database health alone does not test these flows.
- Sign in with the created administrator and open `/admin`. If checking password
  reset, use only a disposable account and a private Session Manager terminal
  for `sudo journalctl -u letgo-marketplace.service`; do not share reset links.

## 6. Failure recovery and rollback

- **Cannot connect to RDS:** verify the endpoint (not an IP), PostgreSQL port
  5432, database name, app role password, DB SG source, and installed CA.
  If a role already exists, step 02 expects its existing password. Do not
  lower TLS verification to work around a certificate error.
- **Audit or build failed:** check the terminal output. Check `free -h`
  and `df -h` for build failures; use a larger box if necessary. Audit errors
  stop the rollout; do not run forced upgrades. Check for network/registry
  errors or ask the instructor to review findings and provide a patched commit.
- **Nginx 502 or app health fails:** use `sudo journalctl -u letgo-marketplace -n 50`
  and `sudo nginx -t`. `/api/health` on loopback should work before testing the
  public proxy. Nginx configuration backups are in
  `/etc/letgo-marketplace/backups/`. On a bare IP that changed, update the
  environment, deploy and rerun Nginx; an Elastic IP avoids that change.
- **Images failing:** verify region, bucket spelling, both policy ARN
  replacements, instance profile and IMDSv2 reachability. If upload or publish
  fails, distinguish `413` (proxy size) from S3 `AccessDenied`. Do not make the
  bucket public to fix it.
- **Certificate failure:** verify the DNS A record from a public resolver and
  TCP 80 externally, and ensure the challenge path bypasses redirection. If
  using dynamic DNS, do not paste provider tokens into scripts or Nginx config.

To redeploy, update the trusted Git checkout and rerun step 04; it accepts an
optional local commit or tag. Never deploy a revision you have not reviewed.
It preserves previous releases and restores the previous pointer on activation
failure. If you need to roll back manually, identify the previous release with
`ls -1 /opt/letgo-marketplace/releases`, then use its exact absolute path:

```bash
sudo ln -sfn /opt/letgo-marketplace/releases/PREVIOUS_RELEASE /opt/letgo-marketplace/current
sudo systemctl restart letgo-marketplace
curl -fsS http://127.0.0.1:3000/api/health
```

The shared environment survives rollback. Database migrations are not undone
by switching the application release. Before later schema updates take an
RDS snapshot if preserving data and review backward compatibility; restoring
a snapshot creates a different endpoint and can lose changes made since the
snapshot.

## 7. Clean up after the workshop

1. If retaining data, export it before removing anything. Otherwise terminate
   **only the workshop EC2 instance** and check for leftover EBS volumes and
   snapshots. Disassociate/release the workshop Elastic IP if allocated.
2. Delete the workshop RDS instance after deciding whether to keep a final
   snapshot. A stopped RDS instance can start again; snapshots and retained
   backups can incur charges. Check and remove any unneeded workshop snapshots.
3. Empty and delete the workshop bucket, including versions/delete markers if
   versioning was enabled. Remove the workshop IAM role or inline policy and
   any public DNS record you added.
4. Clean up the workshop VPC resources and check Billing afterward. EC2, RDS,
   public IPv4, storage, requests, transfers and snapshots may all incur costs.
   No script deletes AWS resources for you.

## 8. Instructor verification before class

The following checks ran locally for this change: Bash syntax and ShellCheck;
IAM JSON and prefix assertions; environment encoding (including reserved
characters); systemd unit verification; release link switching; and Nginx
rollback with a stubbed validator. On disposable PostgreSQL 16.16, the SQL
bootstrap, SCRAM login, TLS hostname rejection, replay without a password
change, both Prisma migrations, category-only seeding and administrator
creation passed. Node 22.24.0 passed clean install, both audits (zero findings
at verification time), lint, type checking, 60 unit tests, and a production
build from a Git archive without `.env` or `DATABASE_URL`. That standalone
build passed local health, CSS, JavaScript and public-logo checks against the
disposable database.

To repeat the script checks from a development checkout:

```bash
bash deploy/tests/check-workshop.sh
bash deploy/tests/check-database.sh
```

The database test needs local PostgreSQL 16 binaries, OpenSSL, Node 22 and
installed dependencies; set `PG_BINDIR` if the server binaries are not on
`PATH`. Set `WORKSHOP_STANDALONE` to an absolute `.next/standalone` directory to
include the local application checks. When Nginx is installed, the first test
also syntax-checks both rendered site templates.

The development machine did not have an isolated Ubuntu 24.04 host or an Nginx
executable. Package installation, live systemd activation, real Nginx syntax
and proxying, Certbot issuance/renewal, Console setup and S3 access were not
exercised. Run the full sequence and browser checklist on a new workshop stack
before class; do not use an existing deployment to test it.
