# AWS deployment runbook — LetGo Marketplace

This is the step-by-step procedure for deploying LetGo Marketplace to a single
**EC2** instance behind **Nginx**, backed by **RDS PostgreSQL**, **S3** for
uploads and **CloudWatch** for logs, metrics and alarms.

> **Student workshop:** start with the [Console and script-assisted guide](../deploy/README.md).
> That path uses no domain, paid DNS zone, NAT gateway, CloudFront or SMTP.
> This is the detailed manual reference, with optional production extensions.
> Use a new stack for practice; these commands are not instructions to
> rename or modify an existing LetGo deployment.

The manual path favours one server and managed AWS services over autoscaling.

---

## Contents

1. [Target architecture](#1-target-architecture)
2. [Before you start](#2-before-you-start)
3. [Phase 1 — Network: VPC, subnets, security groups](#phase-1--network-vpc-subnets-security-groups)
4. [Phase 2 — IAM: EC2 role and policies](#phase-2--iam-ec2-role-and-policies)
5. [Phase 3 — RDS PostgreSQL](#phase-3--rds-postgresql)
6. [Phase 4 — S3 image bucket](#phase-4--s3-image-bucket)
7. [Phase 5 — EC2 instance](#phase-5--ec2-instance)
8. [Phase 6 — Deploy the application](#phase-6--deploy-the-application)
9. [Phase 7 — Nginx and TLS](#phase-7--nginx-and-tls)
10. [Phase 8 — First administrator and verification](#phase-8--first-administrator-and-verification)
11. [Phase 9 — CloudWatch logs and alarms](#phase-9--cloudwatch-logs-and-alarms)
12. [Phase 10 — Backups and recovery](#phase-10--backups-and-recovery)
13. [Phase 11 — Deploying updates and rolling back](#phase-11--deploying-updates-and-rolling-back)
14. [Phase 12 — Security and operations checklist](#phase-12--security-and-operations-checklist)
15. [Troubleshooting](#troubleshooting)
16. [Appendix A — Production environment reference](#appendix-a--production-environment-reference)
17. [Appendix B — Resource inventory and cost](#appendix-b--resource-inventory-and-cost)

---

## 1. Target architecture

```
Internet
   │ 443/80
   ▼
Elastic IP ── Nginx (TLS, reverse proxy) ── Next.js standalone (:3000, localhost)
   │                                              │
   │                                              ├── RDS PostgreSQL (private)
   │                                              ├── S3 bucket (images)
   │                                              └── CloudWatch Logs + alarms
   └── CloudFront + OAC (optional) ── S3 images

Systems Manager Session Manager ── shell access (no inbound SSH)
```

Key choices:

- One `t3.small` (2 vCPU, 2 GB) is enough for the MVP. Use `t3.medium` if you
  build on the instance or expect heavy upload traffic.
- EC2 sits in a public subnet with a public IPv4 (Elastic IP optional). RDS sits in private subnets
  and only accepts port 5432 from the EC2 security group.
- The app talks to S3 through the EC2 instance role. No access keys are written
  to disk.
- CloudFront in front of S3 is optional. Without it, the app issues one-hour
  presigned URLs.
- No NAT gateway is required: EC2 reaches AWS APIs through the internet gateway,
  and RDS does not initiate outbound connections.

---

## 2. Before you start

### 2.1 Accounts and access

- [ ] An AWS account administered through **IAM Identity Center** (or an IAM
      admin user with MFA). Do not use the root user for this runbook.
- [ ] Permission to create VPC, EC2, IAM, RDS, S3, CloudWatch and Route 53
      resources.
- [ ] Optional for HTTPS: a hostname you can edit, for example an
      instructor-provided subdomain. For HTTP, use the public IPv4.
- [ ] A Git remote the instance can read. For a private repository, create a
      read-only deploy key; never embed a personal token in the clone URL.
- [ ] Optional for real verification and password-reset email: an SMTP provider. Amazon SES is
      a natural fit; production access and a verified domain are required before
      real students can receive mail.

### 2.2 Local tools

- AWS CLI v2, configured with `aws configure sso` or a named profile.
- `openssl` (preinstalled on macOS/Linux).
- Optional: `psql` for ad-hoc database checks.

### 2.3 Set shell variables

Run the rest of the runbook from a bash shell. Windows users should use WSL.

```bash
export AWS_PROFILE=letgo-admin          # profile created by aws configure sso
export AWS_REGION=eu-west-1
export AWS_DEFAULT_REGION="$AWS_REGION"
export APP_DOMAIN=marketplace.example.org # optional hostname; for HTTP use your public IPv4
export STACK=letgo-marketplace
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
export S3_BUCKET="${STACK}-images-${ACCOUNT_ID}"
export IMAGE_DOMAIN="images.${APP_DOMAIN}"   # only if you use CloudFront
```

Verify the identity before creating anything:

```bash
aws sts get-caller-identity
aws ec2 describe-regions --query 'Regions[].RegionName' --output text | head
```

**Cost guardrail:** create an AWS Budget for the account (for example a
$75/month limit with alerts at 50/80/100%) before provisioning. The estimate in
[Appendix B](#appendix-b--resource-inventory-and-cost) is roughly
**$40–60/month**.

### 2.4 Choose a naming and tagging convention

Every resource below is tagged `Project=letgo-marketplace` and
`Environment=production`. Tags make cost allocation, cleanup and incident
response much easier. A final tagging command is included where practical.

---

## Phase 1 — Network: VPC, subnets, security groups

RDS requires subnets in at least two Availability Zones, so the VPC uses two
public subnets (EC2) and two private subnets (RDS).

### 1.1 How the address plan works

An IPv4 address is 32 bits. The number after the slash in CIDR notation says how
many leading bits are fixed; the rest are host bits:

- `10.20.0.0/16` fixes the first 16 bits (`10.20`) and leaves 16 host bits, so
  the VPC contains **65,536** addresses (`10.20.0.0`–`10.20.255.255`).
- `10.20.0.0/24` fixes the first 24 bits (`10.20.0`) and leaves 8 host bits, so
  each subnet contains **256** addresses (`10.20.0.0`–`10.20.0.255`).
- Moving from `/16` to `/24` borrows 8 bits, which creates `2^8 = 256` subnets.
  Their network addresses step through the third octet: `10.20.0.0`,
  `10.20.1.0`, `10.20.2.0`, … `10.20.255.0`.

In binary the mask is easier to see. A `/16` fixes the first two octets and a
`/24` fixes the first three; the remaining bits are free to number hosts:

```
10.20.0.0/16 -> 00001010.00010100 | 00000000.00000000
10.20.0.0/24 -> 00001010.00010100.00000000 | 00000000
```

AWS allows a VPC CIDR between `/16` (largest) and `/28` (smallest); each subnet
must also be between `/16` and `/28` and must fit entirely inside the VPC. The
plan below therefore uses the largest allowed VPC and a comfortable `/24` for
each subnet.

The plan used in this runbook:

| Block | Address range | Size | Role |
| --- | --- | --- | --- |
| `10.20.0.0/16` | `10.20.0.0` – `10.20.255.255` | 65,536 | The whole VPC |
| `10.20.0.0/24` | `10.20.0.0` – `10.20.0.255` | 256 | Public subnet A (EC2, AZ a) |
| `10.20.1.0/24` | `10.20.1.0` – `10.20.1.255` | 256 | Public subnet B (spare, AZ b) |
| `10.20.10.0/24` | `10.20.10.0` – `10.20.10.255` | 256 | Private subnet A (RDS, AZ a) |
| `10.20.11.0/24` | `10.20.11.0` – `10.20.11.255` | 256 | Private subnet B (RDS, AZ b) |
| `10.20.2.0/24` … | remaining blocks | 256 each | Reserved for future growth |

The first subnet has the same network address as the VPC (`10.20.0.0`). That is
normal: the VPC is the container, and the subnet is a slice of it.

#### AWS reserves five addresses in every subnet

A generic subnet calculator reports 254 usable hosts in a `/24`. AWS reserves
five, so the real number is **251**:

| Address | Reserved for |
| --- | --- |
| `10.20.0.0` | Network address |
| `10.20.0.1` | VPC router |
| `10.20.0.2` | Amazon-provided DNS |
| `10.20.0.3` | Future AWS use |
| `10.20.0.255` | Broadcast (reserved even though VPCs do not use broadcast) |

So the first assignable address in `10.20.0.0/24` is `10.20.0.4`; the last is
`10.20.0.254`.

#### Why these values were chosen

- **Private range:** `10.0.0.0/8` is reserved for private networks by RFC 1918.
  `10.20.0.0/16` is a memorable, documentation-friendly slice of it.
- **Avoids common collisions:** the AWS default VPC uses `172.31.0.0/16` and
  Docker defaults to `172.17.0.0/16`, so `10.20` avoids both. `192.168.0.0/16`
  is avoided because home routers and VPN clients use it heavily.
- **`/16` for the VPC:** it leaves 256 `/24` subnets for future services without
  making the address plan hard to scan. VPC addresses are free, so there is no
  cost to leaving room.
- **`/24` for each subnet:** after AWS reservations that is 251 usable addresses
  — far more than one EC2 instance and one RDS network interface need, with room
  for a load balancer, a second app server or a staging database later. A `/28`
  would leave only 11 usable addresses and would have to be replaced quickly.
- **Two AZs, not one:** RDS requires a DB subnet group spanning at least two
  Availability Zones. The second public subnet is unused at first but makes a
  future Application Load Balancer or a second app server straightforward.
- **Public vs private is not decided by the CIDR.** A subnet is “public” when
  its route table sends `0.0.0.0/0` to an internet gateway and instances have a
  public IP or Elastic IP. It is “private” when it has no direct internet route.
  Using `0–1` for public and `10–11` for private is only a naming convention; it
  keeps the console and logs easy to read.

#### Check for overlaps before creating anything

If the university VPN, a Transit Gateway or another VPC already uses
`10.20.0.0/16`, routing will conflict. Confirm with the network team and list
existing VPC ranges:

```bash
aws ec2 describe-vpcs \
  --query 'Vpcs[].{Id:VpcId,Cidr:CidrBlock,Default:IsDefault}' \
  --output table
```

If `10.20` is taken, pick another `/16` such as `10.40.0.0/16`, and replace
`10.20` consistently in every CIDR below. Do not mix parts of two ranges.

#### Using a subnet calculator

A calculator is useful for checking boundaries, not for choosing the design.
Two easy options:

**Command line (`ipcalc`):**

```bash
sudo apt-get install -y ipcalc      # Ubuntu; on macOS: brew install ipcalc

ipcalc 10.20.0.0/16
ipcalc 10.20.0.0/24
```

`ipcalc` prints the network, broadcast, host range and host count. For
`10.20.0.0/24` the important lines look like this (wording varies by version):

```
Network:   10.20.0.0/24
HostMin:   10.20.0.1
HostMax:   10.20.0.254
Broadcast: 10.20.0.255
Hosts/Net: 254
```

Remember to subtract AWS's five reserved addresses, giving 251.

**Web or console:**

1. Open a subnet calculator and enter `10.20.0.0/16`.
2. Ask it for `/24` subnets (or “256 subnets”). It will list `10.20.0.0/24`,
   `10.20.1.0/24`, `10.20.2.0/24`, and so on.
3. Copy the four blocks from the table above.
4. In the AWS VPC console, the CIDR field shows the address count and the subnet
   form rejects ranges outside the VPC or overlapping another subnet. That is a
   useful second check before running the CLI commands.

#### Record the plan as shell variables

The commands below use these variables so the numbers are defined in one place:

```bash
export VPC_CIDR=10.20.0.0/16
export PUB_A_CIDR=10.20.0.0/24
export PUB_B_CIDR=10.20.1.0/24
export PRIV_A_CIDR=10.20.10.0/24
export PRIV_B_CIDR=10.20.11.0/24
```

### 1.2 Create the VPC and internet gateway

```bash
VPC_ID=$(aws ec2 create-vpc \
  --cidr-block "$VPC_CIDR" \
  --tag-specifications "ResourceType=vpc,Tags=[{Key=Name,Value=${STACK}-vpc},{Key=Project,Value=${STACK}},{Key=Environment,Value=production}]" \
  --query 'Vpc.VpcId' --output text)

aws ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-support Value=true
aws ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-hostnames Value=true

IGW_ID=$(aws ec2 create-internet-gateway \
  --tag-specifications "ResourceType=internet-gateway,Tags=[{Key=Name,Value=${STACK}-igw},{Key=Project,Value=${STACK}}]" \
  --query 'InternetGateway.InternetGatewayId' --output text)

aws ec2 attach-internet-gateway --vpc-id "$VPC_ID" --internet-gateway-id "$IGW_ID"
```

### 1.3 Create four subnets

```bash
create_subnet() {
  aws ec2 create-subnet \
    --vpc-id "$VPC_ID" \
    --cidr-block "$1" \
    --availability-zone "$2" \
    --tag-specifications "ResourceType=subnet,Tags=[{Key=Name,Value=$3},{Key=Project,Value=${STACK}},{Key=Environment,Value=production}]" \
    --query 'Subnet.SubnetId' --output text
}

PUB_A=$(create_subnet "$PUB_A_CIDR"  "${AWS_REGION}a" "${STACK}-public-a")
PUB_B=$(create_subnet "$PUB_B_CIDR"  "${AWS_REGION}b" "${STACK}-public-b")
PRIV_A=$(create_subnet "$PRIV_A_CIDR" "${AWS_REGION}a" "${STACK}-private-a")
PRIV_B=$(create_subnet "$PRIV_B_CIDR" "${AWS_REGION}b" "${STACK}-private-b")

aws ec2 modify-subnet-attribute --subnet-id "$PUB_A" --map-public-ip-on-launch
aws ec2 modify-subnet-attribute --subnet-id "$PUB_B" --map-public-ip-on-launch
```

`eu-west-1a`/`1b` are used here. Confirm the AZ names for your region with
`aws ec2 describe-availability-zones`.

### 1.4 Route tables

```bash
PUBLIC_RT=$(aws ec2 create-route-table --vpc-id "$VPC_ID" \
  --tag-specifications "ResourceType=route-table,Tags=[{Key=Name,Value=${STACK}-public-rt},{Key=Project,Value=${STACK}}]" \
  --query 'RouteTable.RouteTableId' --output text)

aws ec2 create-route --route-table-id "$PUBLIC_RT" \
  --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID"

aws ec2 associate-route-table --route-table-id "$PUBLIC_RT" --subnet-id "$PUB_A"
aws ec2 associate-route-table --route-table-id "$PUBLIC_RT" --subnet-id "$PUB_B"

PRIVATE_RT=$(aws ec2 create-route-table --vpc-id "$VPC_ID" \
  --tag-specifications "ResourceType=route-table,Tags=[{Key=Name,Value=${STACK}-private-rt},{Key=Project,Value=${STACK}}]" \
  --query 'RouteTable.RouteTableId' --output text)

aws ec2 associate-route-table --route-table-id "$PRIVATE_RT" --subnet-id "$PRIV_A"
aws ec2 associate-route-table --route-table-id "$PRIVATE_RT" --subnet-id "$PRIV_B"
```

The private route table intentionally has no `0.0.0.0/0` route. RDS does not
need outbound internet access.

### 1.5 Security groups

Two groups: one for the app server, one for the database.

```bash
APP_SG=$(aws ec2 create-security-group \
  --group-name "${STACK}-app" \
  --description "LetGo Marketplace app server: HTTP/S only" \
  --vpc-id "$VPC_ID" \
  --tag-specifications "ResourceType=security-group,Tags=[{Key=Project,Value=${STACK}},{Key=Environment,Value=production}]" \
  --query GroupId --output text)

aws ec2 authorize-security-group-ingress --group-id "$APP_SG" \
  --ip-permissions \
  'IpProtocol=tcp,FromPort=80,ToPort=80,IpRanges=[{CidrIp=0.0.0.0/0,Description="HTTP"}]' \
  'IpProtocol=tcp,FromPort=443,ToPort=443,IpRanges=[{CidrIp=0.0.0.0/0,Description="HTTPS"}]'

DB_SG=$(aws ec2 create-security-group \
  --group-name "${STACK}-db" \
  --description "LetGo Marketplace RDS: PostgreSQL from app servers only" \
  --vpc-id "$VPC_ID" \
  --tag-specifications "ResourceType=security-group,Tags=[{Key=Project,Value=${STACK}},{Key=Environment,Value=production}]" \
  --query GroupId --output text)

aws ec2 authorize-security-group-ingress --group-id "$DB_SG" \
  --protocol tcp --port 5432 --source-group "$APP_SG"
```

**No inbound SSH rule is created.** Shell access uses Systems Manager Session
Manager, which is authorised through IAM and does not need port 22.

Checkpoint:

```bash
echo "VPC=$VPC_ID APP_SG=$APP_SG DB_SG=$DB_SG PUB_A=$PUB_A PRIV_A=$PRIV_A"
```

Save these IDs; later phases use them. If you lose the shell, retrieve them with
`aws ec2 describe-security-groups --filters Name=group-name,Values=letgo-marketplace-app`.

---

## Phase 2 — IAM: EC2 role and policies

The instance role allows exactly three things:

1. Read/write objects under `listings/` and `avatars/` in the image bucket.
2. Publish logs and metrics to CloudWatch (AWS managed policy).
3. Be managed by Session Manager (AWS managed policy).

No IAM access keys are created. The AWS SDK picks up role credentials from the
instance metadata service automatically.

### 2.1 Write the S3 policy

```bash
cat > /tmp/letgo-s3-policy.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ObjectReadWrite",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::${S3_BUCKET}/listings/*",
        "arn:aws:s3:::${S3_BUCKET}/avatars/*"
      ]
    }
  ]
}
JSON
```

For the Console, use the [same policy template](../deploy/iam/s3-access-policy.json).
`GetObject` also covers `HeadObject`. The LetGo storage implementation has no
bucket-listing operation.

### 2.2 Write the trust policy and create the role

```bash
cat > /tmp/letgo-ec2-trust.json <<'JSON'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "ec2.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
JSON

S3_POLICY_ARN=$(aws iam create-policy \
  --policy-name "${STACK}-ec2-s3" \
  --policy-document file:///tmp/letgo-s3-policy.json \
  --query Policy.Arn --output text)

aws iam create-role \
  --role-name "${STACK}-ec2" \
  --assume-role-policy-document file:///tmp/letgo-ec2-trust.json

aws iam attach-role-policy --role-name "${STACK}-ec2" --policy-arn "$S3_POLICY_ARN"
aws iam attach-role-policy --role-name "${STACK}-ec2" \
  --policy-arn arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy
aws iam attach-role-policy --role-name "${STACK}-ec2" \
  --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore

aws iam create-instance-profile --instance-profile-name "${STACK}-ec2"
aws iam add-role-to-instance-profile \
  --instance-profile-name "${STACK}-ec2" \
  --role-name "${STACK}-ec2"
```

IAM changes can take 10–30 seconds to propagate. Wait before launching EC2.

### 2.3 Human access (recommended)

Use IAM Identity Center permission sets for people, not long-lived access keys.
For a single operator, an admin role with MFA is acceptable. Do not put access
keys on the EC2 instance or in the repository.

Rotation practice: if the S3 policy changes, create a new policy version and set
it as default, then delete old versions after verification.

Checkpoint:

```bash
aws iam get-instance-profile --instance-profile-name "${STACK}-ec2" \
  --query 'InstanceProfile.Roles[].RoleName'
```

Expected: `["letgo-marketplace-ec2"]`.

---

## Phase 3 — RDS PostgreSQL

### 3.1 Create a parameter group that forces SSL

```bash
aws rds create-db-parameter-group \
  --db-parameter-group-name "${STACK}-pg16" \
  --db-parameter-group-family postgres16 \
  --description "LetGo Marketplace PostgreSQL 16"

aws rds modify-db-parameter-group \
  --db-parameter-group-name "${STACK}-pg16" \
  --parameters "ParameterName=rds.force_ssl,ParameterValue=1,ApplyMethod=pending-reboot"
```

### 3.2 Create the DB subnet group

RDS needs at least two subnets in different AZs:

```bash
aws rds create-db-subnet-group \
  --db-subnet-group-name "${STACK}-db-subnets" \
  --db-subnet-group-description "Private subnets for LetGo Marketplace" \
  --subnet-ids "$PRIV_A" "$PRIV_B"
```

### 3.3 Create the instance

Check the latest supported PostgreSQL 16 minor version first:

```bash
aws rds describe-db-engine-versions --engine postgres --default-only \
  --query 'DBEngineVersions[0].EngineVersion' --output text

export PG_VERSION=16.9   # replace with the value printed above
```

Then create the instance. `--manage-master-user-password` stores the master
password in Secrets Manager, so it never appears in shell history or a
CloudFormation template.

```bash
aws rds create-db-instance \
  --db-instance-identifier "${STACK}-db" \
  --db-instance-class db.t4g.micro \
  --engine postgres \
  --engine-version "$PG_VERSION" \
  --db-name letgo \
  --master-username letgo_admin \
  --manage-master-user-password \
  --allocated-storage 20 \
  --max-allocated-storage 100 \
  --storage-type gp3 \
  --storage-encrypted \
  --db-subnet-group-name "${STACK}-db-subnets" \
  --vpc-security-group-ids "$DB_SG" \
  --db-parameter-group-name "${STACK}-pg16" \
  --no-publicly-accessible \
  --backup-retention-period 14 \
  --deletion-protection

aws rds wait db-instance-available --db-instance-identifier "${STACK}-db"
```

Optional for a production pilot: enable Performance Insights and a 7-day
retention window in the console. It is not required for the MVP.

Get the endpoint and master secret ARN:

```bash
DB_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier "${STACK}-db" \
  --query 'DBInstances[0].Endpoint.Address' --output text)

MASTER_SECRET_ARN=$(aws rds describe-db-instances \
  --db-instance-identifier "${STACK}-db" \
  --query 'DBInstances[0].MasterUserSecret.SecretArn' --output text)

echo "DB_ENDPOINT=$DB_ENDPOINT"
```

### 3.4 Create the application database role

Prisma migrations run as the dedicated `letgo_app` role; the master role is
only used for administration. Run this from a host that can reach private
RDS (e.g. the EC2 instance after Phase 5).

The migration `20261209003054_listing_constraints_and_search_indexes` runs
`CREATE EXTENSION IF NOT EXISTS pg_trgm`. Preinstall it as the database owner
so the app role does not need `CREATE` on the database itself. Install the CA
bundle **before** connecting:

```bash
sudo install -d -m 0755 /etc/letgo-marketplace/certs
sudo curl -fsSLo /etc/letgo-marketplace/certs/rds-global-bundle.pem \
  https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
sudo chmod 0644 /etc/letgo-marketplace/certs/rds-global-bundle.pem
psql -X -W "host=$DB_ENDPOINT port=5432 dbname=letgo user=letgo_admin sslmode=verify-full sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem"
```

In `psql` (first setup only), enter:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE ROLE letgo_app LOGIN;
\password letgo_app
GRANT CONNECT ON DATABASE letgo TO letgo_app;
GRANT USAGE, CREATE ON SCHEMA public TO letgo_app;
\q
```

Use `\password` interactively, not a quoted `ALTER ROLE ... PASSWORD` passed
on the command line. On a rerun keep the existing password. Verify the app
role over TLS, with the RDS DNS endpoint (not an IP address):

```bash
psql -X -W "host=$DB_ENDPOINT port=5432 dbname=letgo user=letgo_app sslmode=verify-full sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem" \
  -c 'SELECT current_user, current_database();'
```

Store the connection string only in the server environment file:

```dotenv
DATABASE_URL="postgresql://letgo_app:PASSWORD@DB_ENDPOINT:5432/letgo?sslmode=verify-full&sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem"
```

`CREATEDB` is not needed in production because `prisma migrate deploy` does not
use a shadow database.

Prisma 7 uses the PostgreSQL driver adapter at runtime. Use the CA path with
`sslmode=verify-full` instead of relying on the old `sslmode=require` example.
`prisma.config.ts` translates these settings for the migration engine and uses
the full PEM bundle with OpenSSL on Linux. This does not require a change to
the database name, user, schema, or migration history.

---

## Phase 4 — S3 image bucket

### 4.1 Create and harden the bucket

Bucket names are globally unique; the account ID suffix avoids collisions.

```bash
if [ "$AWS_REGION" = "us-east-1" ]; then
  aws s3api create-bucket --bucket "$S3_BUCKET" --region "$AWS_REGION"
else
  aws s3api create-bucket --bucket "$S3_BUCKET" --region "$AWS_REGION" \
    --create-bucket-configuration LocationConstraint="$AWS_REGION"
fi

aws s3api put-public-access-block \
  --bucket "$S3_BUCKET" \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

aws s3api put-bucket-ownership-controls \
  --bucket "$S3_BUCKET" \
  --ownership-controls 'Rules=[{ObjectOwnership=BucketOwnerEnforced}]'

aws s3api put-bucket-encryption \
  --bucket "$S3_BUCKET" \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"},"BucketKeyEnabled":true}]}'

aws s3api put-bucket-versioning \
  --bucket "$S3_BUCKET" \
  --versioning-configuration Status=Enabled
```

### 4.2 Lifecycle rule

Keep deleted objects recoverable for 30 days, and clean up abandoned multipart
uploads:

```bash
cat > /tmp/letgo-s3-lifecycle.json <<'JSON'
{
  "Rules": [
    {
      "ID": "abort-incomplete-uploads",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 3 }
    },
    {
      "ID": "expire-noncurrent-versions",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "NoncurrentVersionExpiration": { "NoncurrentDays": 30 }
    }
  ]
}
JSON

aws s3api put-bucket-lifecycle-configuration \
  --bucket "$S3_BUCKET" \
  --lifecycle-configuration file:///tmp/letgo-s3-lifecycle.json
```

The app sets `Cache-Control: public, max-age=31536000, immutable` on uploads.
Keys are UUID-based and never reused, so aggressive caching is safe.

### 4.3 Optional: CloudFront with Origin Access Control

Use CloudFront if you want a custom image domain, edge caching and no presigned
URLs in HTML. Skip this section for a minimal deployment; the app will fall back
to one-hour presigned URLs.

1. Request an ACM certificate in **us-east-1** for `images.<APP_DOMAIN>`.
2. **CloudFront → Create distribution**:
   - Origin: the S3 bucket, **Origin access control (OAC)** — create one.
   - Viewer protocol policy: **Redirect HTTP to HTTPS**.
   - Cache policy: **CachingOptimized**.
   - Alternate domain name: `images.<APP_DOMAIN>`; attach the ACM certificate.
   - Compression: on.
3. Copy the bucket policy CloudFront offers, or apply the equivalent:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontOAC",
      "Effect": "Allow",
      "Principal": { "Service": "cloudfront.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::REPLACE_WITH_BUCKET/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::REPLACE_WITH_ACCOUNT:distribution/REPLACE_WITH_DISTRIBUTION_ID"
        }
      }
    }
  ]
}
```

4. Point `images.<APP_DOMAIN>` at the distribution with a Route 53 alias or a
   CNAME.
5. Set `S3_PUBLIC_BASE_URL=https://images.<APP_DOMAIN>` in the app environment.

Keep S3 Block Public Access enabled. CloudFront reads the bucket through OAC;
the bucket itself stays private.

---

## Phase 5 — EC2 instance

Ubuntu 24.04 LTS is used as the primary path because Nginx, Certbot and the
PostgreSQL client are all in the standard repositories. Amazon Linux 2023 notes
are included at the end of the phase.

### 5.1 Launch the instance

```bash
AMI_ID=$(aws ssm get-parameter \
  --name /aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id \
  --query 'Parameter.Value' --output text)

cat > /tmp/letgo-user-data.sh <<'EOF'
#!/bin/bash
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update -y
apt-get upgrade -y
apt-get install -y nginx git curl ca-certificates jq postgresql-client gnupg

install -d -m 0755 /etc/apt/keyrings
curl -fsSLo /tmp/nodesource.asc https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key
fingerprint=$(gpg --batch --with-colons --show-keys /tmp/nodesource.asc |
  awk -F: '$1=="pub"{primary=1} $1=="fpr" && primary {print $10; primary=0}')
test "$fingerprint" = 6F71F525282841EEDAF851B42F59B5F99B1BE0B4
gpg --batch --yes --dearmor -o /etc/apt/keyrings/letgo-nodesource.gpg /tmp/nodesource.asc
chmod 0644 /etc/apt/keyrings/letgo-nodesource.gpg
echo 'deb [arch=amd64 signed-by=/etc/apt/keyrings/letgo-nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main' \
  > /etc/apt/sources.list.d/letgo-node22.list
apt-get update -y
apt-get install -y 'nodejs=22.*'

# 2 GB swap keeps the Next.js build from being OOM-killed on a 2 GB instance.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

timedatectl set-timezone Africa/Accra
systemctl enable --now nginx
EOF

INSTANCE_ID=$(aws ec2 run-instances \
  --image-id "$AMI_ID" \
  --instance-type t3.small \
  --subnet-id "$PUB_A" \
  --security-group-ids "$APP_SG" \
  --iam-instance-profile Name="${STACK}-ec2" \
  --metadata-options HttpTokens=required,HttpPutResponseHopLimit=1,HttpEndpoint=enabled \
  --block-device-mappings '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":30,"VolumeType":"gp3","Encrypted":true,"DeleteOnTermination":true}}]' \
  --user-data file:///tmp/letgo-user-data.sh \
  --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=${STACK}-app},{Key=Project,Value=${STACK}},{Key=Environment,Value=production}]" \
  --query 'Instances[0].InstanceId' --output text)

aws ec2 wait instance-running --instance-ids "$INSTANCE_ID"
```

The Ubuntu root device is `/dev/sda1`; the block-device mapping replaces the
default 8 GB volume with 30 GB gp3.

### 5.2 Optional Elastic IP and DNS

For HTTP use the instance's auto-assigned public IPv4. For a stable IP or a DNS
record that should survive stop/start, allocate an Elastic IP:

```bash
ALLOC_ID=$(aws ec2 allocate-address --domain vpc \
  --tag-specifications "ResourceType=elastic-ip,Tags=[{Key=Project,Value=${STACK}},{Key=Environment,Value=production}]" \
  --query AllocationId --output text)

aws ec2 associate-address --instance-id "$INSTANCE_ID" --allocation-id "$ALLOC_ID"

PUBLIC_IP=$(aws ec2 describe-instances --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)

echo "Point ${APP_DOMAIN} A -> ${PUBLIC_IP}"
```

Create an **A record** for `APP_DOMAIN` pointing at the Elastic IP in Route 53
or at your registrar. Wait for DNS to resolve before requesting a certificate:

```bash
dig +short "$APP_DOMAIN"
```

### 5.3 Connect with Session Manager

Wait 1–2 minutes for the SSM agent and instance profile, then:

```bash
aws ssm start-session --target "$INSTANCE_ID"
```

If the session fails, check `systemctl status amazon-ssm-agent` via the EC2
serial console and confirm the instance profile is attached.

### 5.4 Amazon Linux 2023 differences

If you choose AL2023 instead of Ubuntu:

```bash
sudo dnf update -y
sudo dnf install -y nginx git tar gzip openssl jq postgresql15 amazon-cloudwatch-agent
curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
sudo dnf install -y nodejs
sudo systemctl enable --now nginx
```

Certbot packaging varies by AL2023 release. If `dnf install certbot` is not
available, use Ubuntu or install Certbot from the official container/snap
instructions. The CloudWatch agent is already available as
`amazon-cloudwatch-agent`.

---

## Phase 6 — Deploy the application

### 6.1 Create the service user and release directories

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin letgo
sudo mkdir -p /opt/letgo-marketplace/releases /var/log/letgo-marketplace
sudo chown -R letgo:letgo /opt/letgo-marketplace /var/log/letgo-marketplace
```

Releases live in timestamped directories, with `current` as a symlink. This
makes updates and rollbacks much less stressful than editing a live checkout.

```bash
RELEASE=$(date -u +%Y%m%d%H%M%S)
sudo -u letgo mkdir -p "/opt/letgo-marketplace/releases/$RELEASE"
sudo -u letgo -H git clone <YOUR_REPO_URL> "/opt/letgo-marketplace/releases/$RELEASE"

sudo ln -sfn "/opt/letgo-marketplace/releases/$RELEASE" /opt/letgo-marketplace/current
```

For a private repository, install a read-only deploy key in
`/home/letgo/.ssh/` (`chmod 600`) and add the host key to `known_hosts` before
cloning. Do not use a personal access token in the remote URL.

### 6.2 Create the environment file

Use the app password set in Phase 3, not the master password. On first setup,
create `/etc/letgo-marketplace.env` with mode `0600`, owned by `letgo`, and
edit it privately (do not enter secrets in command arguments). Percent-encode
reserved characters in the database password before inserting it in the URL.

```bash
sudo install -m 600 -o letgo -g letgo /dev/null /etc/letgo-marketplace.env
sudoedit /etc/letgo-marketplace.env
```

```dotenv
NODE_ENV="production"
PORT="3000"
HOSTNAME="127.0.0.1"
APP_URL="http://PUBLIC_IPV4"
COOKIE_SECURE="false"
DATABASE_URL="postgresql://letgo_app:ENCODED_PASSWORD@DB_ENDPOINT:5432/letgo?sslmode=verify-full&sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem"
REQUIRE_EMAIL_VERIFICATION="false"
ALLOWED_EMAIL_DOMAINS=""
STORAGE_DRIVER="s3"
AWS_REGION="eu-west-1"
S3_BUCKET_NAME="REPLACE_WITH_BUCKET"
S3_PUBLIC_BASE_URL=""
EMAIL_DRIVER="console"
SEED_DEMO="false"
```

Notes:

- `HOSTNAME=127.0.0.1` keeps Node bound to loopback. Nginx is the only public
  listener.
- `NEXT_PUBLIC_*` values are compiled into the build. Changing them requires a
  rebuild, not just a restart.
- If you are **not** using CloudFront, remove the `S3_PUBLIC_BASE_URL` line (or
  leave it empty) so presigned URLs are generated.
- `REQUIRE_EMAIL_VERIFICATION=true` only makes sense when SMTP actually works.
  For a pilot without SMTP, set it to `false` and switch it on once SES is
  verified.
- Do not add `ADMIN_*` variables here. They are only used by the one-off
  `create-admin` command.

For a stronger secrets story, store the database and SMTP passwords in SSM
Parameter Store as `SecureString` values and render the environment file during
deployment. The instance role would then need `ssm:GetParameter` on those
parameters. The simpler file-based approach is acceptable for a single-server
MVP as long as the file is `0600` and never committed.

### 6.3 Build and migrate

Run the build and migrations as the service user. Use a current
Node.js 22 release (Prisma requires **22.12.0 or newer** on the 22 line):

```bash
sudo -u letgo -H bash -lc '
  cd /opt/letgo-marketplace/current
  npm ci --include=dev
  npm audit
  npm audit --omit=dev
  npm run build
'
```

`npm run build` generates the Prisma client, builds Next.js and packages
`.next/static` and `public` into `.next/standalone`. It removes environment file
copies from the artifact; systemd supplies them through `EnvironmentFile`.
Dev dependencies are required for the CLI and `tsx`, so do not use `--omit=dev`
for the build and migrations.

Make the private environment available to the Prisma CLI after building.
Apply committed migrations and seed only the required categories. Do not use
`migrate dev` or enable demo data on a deployed database.

```bash
sudo -u letgo -H bash -euc '
  cd /opt/letgo-marketplace/current
  ln -s /etc/letgo-marketplace.env .env # first time in each release
  npm run db:deploy
  SEED_DEMO=false ADMIN_EMAIL= npm run db:seed
'
```

### 6.4 systemd service

Create `/etc/systemd/system/letgo-marketplace.service`:

```ini
[Unit]
Description=LetGo Marketplace
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=letgo
Group=letgo
WorkingDirectory=/opt/letgo-marketplace/current/.next/standalone
EnvironmentFile=/etc/letgo-marketplace.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5

StandardOutput=append:/var/log/letgo-marketplace/app.log
StandardError=append:/var/log/letgo-marketplace/error.log

UMask=0027
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/letgo-marketplace/current/.next/cache /var/log/letgo-marketplace

[Install]
WantedBy=multi-user.target
```

Pre-create the log files so systemd does not create them as root:

```bash
sudo install -m 640 -o letgo -g letgo /dev/null /var/log/letgo-marketplace/app.log
sudo install -m 640 -o letgo -g letgo /dev/null /var/log/letgo-marketplace/error.log

sudo systemctl daemon-reload
sudo systemctl enable --now letgo-marketplace
sudo systemctl status letgo-marketplace --no-pager
curl -s http://127.0.0.1:3000/api/health
```

The health endpoint returns `{"status":"ok","database":"ok",...}` only when
PostgreSQL responds. A `503` means the app is running but cannot reach the
database; check `DATABASE_URL`, the DB security group and RDS status.

### 6.5 Log rotation

Create `/etc/logrotate.d/letgo-marketplace`:

```
/var/log/letgo-marketplace/*.log {
  daily
  rotate 14
  compress
  missingok
  notifempty
  copytruncate
  su letgo letgo
}
```

Validate:

```bash
sudo logrotate -d /etc/logrotate.d/letgo-marketplace
```

---

## Phase 7 — Nginx and TLS

### 7.1 HTTP configuration (sufficient for a disposable workshop)

Use your public IP or hostname as `APP_DOMAIN`. Leave the stock default site in
place for unmatched hosts. If you already have a site file, copy it outside
`sites-enabled` before editing. The webroot leaves room for optional HTTP-01
validation later:

```bash
sudo install -d -m 0755 /var/www/letgo-marketplace-acme/.well-known/acme-challenge
sudo tee /etc/nginx/sites-available/letgo-marketplace >/dev/null <<EOF
server {
    listen 80;
    server_name ${APP_DOMAIN};

    client_max_body_size 8m;

    location ^~ /.well-known/acme-challenge/ {
        root /var/www/letgo-marketplace-acme;
        try_files \$uri =404;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 65s;
    }
}
EOF

sudo ln -sfn /etc/nginx/sites-available/letgo-marketplace /etc/nginx/sites-enabled/letgo-marketplace
sudo nginx -t && sudo systemctl reload nginx
```

`X-Forwarded-For $remote_addr` **overwrites** any client-supplied header. The
app's rate limiter trusts the first value, so appending with
`$proxy_add_x_forwarded_for` would let a client spoof its IP. If you later put a
load balancer or CDN in front of Nginx, update this deliberately and only trust
known proxies.

For HTTP only, verify `http://${APP_DOMAIN}/api/health` and skip to Phase 8.
Use disposable sign-ins until HTTPS is in place.

### 7.2 Obtain a certificate (optional)

First use a hostname with a public A record pointing to this instance and
reachable port 80. Verify that a file placed in the ACME challenge directory is
served publicly at `/.well-known/acme-challenge/<file>` before issuing:

```bash
sudo apt-get install -y certbot
sudo certbot certonly --webroot -w /var/www/letgo-marketplace-acme -d "${APP_DOMAIN}"
sudo install -m 0755 deploy/templates/reload-nginx.sh /etc/letsencrypt/renewal-hooks/deploy/letgo-reload-nginx
sudo systemctl enable --now certbot.timer
```

Certbot writes the certificate to `/etc/letsencrypt/live/${APP_DOMAIN}/` and
installs a renewal timer. Test renewal without hitting rate limits:

```bash
sudo certbot renew --dry-run --run-deploy-hooks
systemctl list-timers | grep -i certbot
```

### 7.3 Final Nginx configuration

Replace the file only after certificate issuance, keeping a backup. Set
`APP_URL="https://YOUR_HOSTNAME"` and `COOKIE_SECURE="true"` in the environment
file and restart LetGo. The JSON access log is used by CloudWatch in Phase 9.

```bash
sudo tee /etc/nginx/sites-available/letgo-marketplace >/dev/null <<EOF
map \$http_upgrade \$connection_upgrade {
    default upgrade;
    ''      close;
}

log_format json_combined escape=json
  '{"time":"\$time_iso8601","remote_addr":"\$remote_addr",'
  '"request":"\$request","status":\$status,"bytes":\$body_bytes_sent,'
  '"referer":"\$http_referer","ua":"\$http_user_agent",'
  '"request_time":\$request_time}';

server {
    listen 80;
    server_name ${APP_DOMAIN};
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/letgo-marketplace-acme;
        try_files \$uri =404;
    }
    location / {
        return 301 https://${APP_DOMAIN}\$request_uri;
    }
}

server {
    listen 443 ssl;
    http2 on;
    server_name ${APP_DOMAIN};

    ssl_certificate     /etc/letsencrypt/live/${APP_DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${APP_DOMAIN}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;

    server_tokens off;
    client_max_body_size 8m;
    proxy_hide_header Strict-Transport-Security;

    access_log /var/log/nginx/letgo-access.log json_combined;
    error_log  /var/log/nginx/letgo-error.log warn;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$connection_upgrade;
        proxy_read_timeout 65s;
        proxy_send_timeout 65s;
    }

    location = /api/health {
        proxy_pass http://127.0.0.1:3000/api/health;
        access_log off;
    }
}
EOF

sudo nginx -t && sudo systemctl reload nginx
```

`http2 on;` requires Nginx 1.25.1 or newer (Ubuntu 24.04 ships 1.24). If
`nginx -t` rejects it, use `listen 443 ssl http2;` instead.

The app emits a nonce-based CSP and sends a long HSTS policy on HTTPS. This
example hides that HSTS header at Nginx for temporary domains. Evaluate HSTS
separately for a stable production hostname; do not preload workshop domains.

### 7.4 Redirect and headers checkpoint

```bash
curl -sI "http://${APP_DOMAIN}" | head -5          # expect 301
curl -sI "https://${APP_DOMAIN}" | grep -i -E 'content-security|x-frame'
curl -fsS "https://${APP_DOMAIN}/api/health"
```

If the certificate fails, confirm DNS resolves to the Elastic IP, port 80 is
open in the app security group, and no other server block is claiming the name.

---

## Phase 8 — First administrator and verification

### 8.1 Create the first administrator

Run interactively over Session Manager. The script prompts for name and email,
generates a strong password and prints it **once**:

```bash
sudo -u letgo -H bash -lc '
  cd /opt/letgo-marketplace/current
  npm run create-admin
'
```

Store the generated password in the team password manager, sign in, and change
it from `/profile`. There is deliberately no public “make me admin” route.

For automation, `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` can be supplied
for a single command. Avoid putting the password in shell history; prefer the
interactive path or a secret injected by your deployment tool.

### 8.2 Functional smoke test

Work through this list in a browser against the configured origin. Use
disposable credentials for HTTP.

- [ ] Home page loads with images and no mixed-content or CSP errors.
- [ ] Register a **non-admin** account with an allowed email domain.
- [ ] Receive and open the verification email (if enabled).
- [ ] Sign in; the session survives a page reload.
- [ ] Create a listing with 2–3 images; images render.
- [ ] Confirm the object exists in S3 under `listings/<userId>/`.
- [ ] Browse, search, filter by category and condition, sort, paginate.
- [ ] Save and unsave a listing; the favourites page updates.
- [ ] Open a listing and use “Contact on WhatsApp”; a `wa.me` link opens.
      The seller's number must not appear in the page HTML.
- [ ] Report a listing; it appears in the admin report queue.
- [ ] Sign in as the administrator; open `/admin`, review reports and suspend a
      test user.
- [ ] Edit and soft-delete a listing; it disappears from public browse.
- [ ] Request a password reset and complete it (requires SMTP).
- [ ] Check `/api/health` over HTTPS.
- [ ] Check `Error` log and Nginx 4xx/5xx entries for unexpected failures.

Useful server checks:

```bash
sudo systemctl status letgo-marketplace nginx --no-pager
sudo tail -n 50 /var/log/letgo-marketplace/error.log
sudo tail -n 20 /var/log/nginx/letgo-error.log
```

Inspect image keys in the S3 Console with your human operator role. The app
instance role cannot list the bucket. Never use `SEED_DEMO=true` on a deployed
database: it creates demo accounts with a known password.

---

## Phase 9 — CloudWatch logs and alarms

### 9.1 Install and configure the CloudWatch agent

On Ubuntu:

```bash
wget -q https://amazoncloudwatch-agent.s3.amazonaws.com/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i -E ./amazon-cloudwatch-agent.deb
```

On Amazon Linux 2023:

```bash
sudo dnf install -y amazon-cloudwatch-agent
```

Create `/opt/aws/amazon-cloudwatch-agent/etc/config.json`:

```json
{
  "agent": {
    "metrics_collection_interval": 60,
    "run_as_user": "root"
  },
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/letgo-marketplace/app.log",
            "log_group_name": "/letgo-marketplace/app",
            "log_stream_name": "{instance_id}",
            "timezone": "UTC"
          },
          {
            "file_path": "/var/log/letgo-marketplace/error.log",
            "log_group_name": "/letgo-marketplace/error",
            "log_stream_name": "{instance_id}",
            "timezone": "UTC"
          },
          {
            "file_path": "/var/log/nginx/letgo-access.log",
            "log_group_name": "/letgo-marketplace/nginx-access",
            "log_stream_name": "{instance_id}",
            "timezone": "UTC"
          },
          {
            "file_path": "/var/log/nginx/letgo-error.log",
            "log_group_name": "/letgo-marketplace/nginx-error",
            "log_stream_name": "{instance_id}",
            "timezone": "UTC"
          }
        ]
      }
    }
  },
  "metrics": {
    "namespace": "letgo-marketplace",
    "append_dimensions": {
      "InstanceId": "${aws:InstanceId}"
    },
    "metrics_collected": {
      "disk": {
        "measurement": [
          { "name": "used_percent", "rename": "disk_used_percent" }
        ],
        "resources": ["/"]
      },
      "mem": {
        "measurement": [
          { "name": "mem_used_percent", "rename": "mem_used_percent" }
        ]
      }
    }
  }
}
```

Start it:

```bash
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/config.json

sudo systemctl status amazon-cloudwatch-agent --no-pager
```

Verify logs arrive:

```bash
aws logs describe-log-groups --log-group-name-prefix /letgo-marketplace \
  --query 'logGroups[].logGroupName'

aws logs describe-log-streams --log-group-name /letgo-marketplace/app \
  --order-by LastEventTime --descending --max-items 1
```

Set retention so logs do not accumulate forever:

```bash
for group in app error nginx-access nginx-error; do
  aws logs put-retention-policy \
    --log-group-name "/letgo-marketplace/$group" \
    --retention-in-days 30
done
```

### 9.2 Alert topic

```bash
SNS_ARN=$(aws sns create-topic \
  --name "${STACK}-alerts" \
  --query TopicArn --output text)

aws sns subscribe \
  --topic-arn "$SNS_ARN" \
  --protocol email \
  --notification-endpoint ops@example.edu
```

Confirm the subscription from the email before relying on alarms.

### 9.3 Core alarms

EC2 CPU:

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-ec2-cpu-high" \
  --alarm-description "EC2 CPU above 80% for 10 minutes" \
  --namespace AWS/EC2 --metric-name CPUUtilization \
  --statistic Average --period 300 --evaluation-periods 2 \
  --threshold 80 --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --dimensions Name=InstanceId,Value="$INSTANCE_ID" \
  --alarm-actions "$SNS_ARN" --ok-actions "$SNS_ARN"
```

Instance status checks:

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-ec2-status-check" \
  --alarm-description "EC2 status check failed" \
  --namespace AWS/EC2 --metric-name StatusCheckFailed \
  --statistic Maximum --period 60 --evaluation-periods 2 \
  --threshold 0 --comparison-operator GreaterThanThreshold \
  --treat-missing-data breaching \
  --dimensions Name=InstanceId,Value="$INSTANCE_ID" \
  --alarm-actions "$SNS_ARN" --ok-actions "$SNS_ARN"
```

Disk usage uses the `CWAgent` namespace. First confirm the exact dimensions,
because the device name differs between Nitro instance types:

```bash
aws cloudwatch list-metrics --namespace CWAgent \
  --query 'Metrics[?MetricName==`disk_used_percent`].Dimensions'
```

Then substitute `device` and `fstype` from that output:

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-disk-high" \
  --alarm-description "Root disk above 80%" \
  --namespace CWAgent --metric-name disk_used_percent \
  --statistic Average --period 300 --evaluation-periods 2 \
  --threshold 80 --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --dimensions Name=InstanceId,Value="$INSTANCE_ID" \
               Name=path,Value=/ \
               Name=device,Value=nvme0n1p1 \
               Name=fstype,Value=ext4 \
  --alarm-actions "$SNS_ARN"
```

RDS CPU, storage and connections:

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-rds-cpu-high" \
  --namespace AWS/RDS --metric-name CPUUtilization \
  --statistic Average --period 300 --evaluation-periods 2 \
  --threshold 80 --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --dimensions Name=DBInstanceIdentifier,Value="${STACK}-db" \
  --alarm-actions "$SNS_ARN"

aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-rds-storage-low" \
  --namespace AWS/RDS --metric-name FreeStorageSpace \
  --statistic Average --period 300 --evaluation-periods 1 \
  --threshold 5368709120 --comparison-operator LessThanThreshold \
  --treat-missing-data breaching \
  --dimensions Name=DBInstanceIdentifier,Value="${STACK}-db" \
  --alarm-actions "$SNS_ARN"

aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-rds-connections-high" \
  --namespace AWS/RDS --metric-name DatabaseConnections \
  --statistic Average --period 300 --evaluation-periods 2 \
  --threshold 80 --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --dimensions Name=DBInstanceIdentifier,Value="${STACK}-db" \
  --alarm-actions "$SNS_ARN"
```

Adjust the connection threshold to roughly 80% of the instance's
`max_connections`. For a single Next.js server, a handful of connections is
normal.

### 9.4 HTTP 5xx alarm from Nginx

Turn the JSON access log into a metric:

```bash
aws logs put-metric-filter \
  --log-group-name /letgo-marketplace/nginx-access \
  --filter-name nginx-5xx \
  --filter-pattern '{ $.status >= 500 }' \
  --metric-transformations \
  'metricName=Nginx5xx,metricNamespace=letgo-marketplace,metricValue=1,defaultValue=0'

aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-nginx-5xx" \
  --alarm-description "More than 10 server errors in 5 minutes" \
  --namespace letgo-marketplace --metric-name Nginx5xx \
  --statistic Sum --period 300 --evaluation-periods 1 \
  --threshold 10 --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --alarm-actions "$SNS_ARN"
```

### 9.5 Optional: external health check

A Route 53 HTTPS health check catches “the whole instance is unreachable”, which
CloudWatch metrics alone cannot:

```bash
HC_ID=$(aws route53 create-health-check \
  --caller-reference "letgo-$(date +%s)" \
  --health-check-config "{
    \"Type\":\"HTTPS\",
    \"FullyQualifiedDomainName\":\"${APP_DOMAIN}\",
    \"ResourcePath\":\"/api/health\",
    \"RequestInterval\":30,
    \"FailureThreshold\":3,
    \"EnableSNI\":true
  }" \
  --query 'HealthCheck.Id' --output text)

aws cloudwatch put-metric-alarm \
  --alarm-name "${STACK}-health-check" \
  --namespace AWS/Route53 --metric-name HealthCheckStatus \
  --statistic Minimum --period 60 --evaluation-periods 2 \
  --threshold 1 --comparison-operator LessThanThreshold \
  --treat-missing-data breaching \
  --dimensions Name=HealthCheckId,Value="$HC_ID" \
  --alarm-actions "$SNS_ARN"
```

Route 53 health checks carry a small monthly charge. A free external uptime
monitor is an acceptable substitute for a pilot.

### 9.6 Checkpoint

```bash
aws cloudwatch describe-alarms \
  --query 'MetricAlarms[].{Name:AlarmName,State:StateValue}' --output table
```

Alarms should be `OK` or `INSUFFICIENT_DATA`, not stuck in `ALARM` from a
misconfigured dimension.

---

## Phase 10 — Backups and recovery

### 10.1 RDS

- Automated backups: 14 days (set at creation). Keep **deletion protection** on.
- Take a manual snapshot before risky changes and once a month:

```bash
aws rds create-db-snapshot \
  --db-instance-identifier "${STACK}-db" \
  --db-snapshot-identifier "${STACK}-db-$(date -u +%Y%m%d)"
```

- Keep monthly snapshots for at least 90 days. Add a lifecycle policy through
  AWS Backup if you want this automated.
- Test a restore into a temporary instance at least once per semester:

```bash
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier "${STACK}-db-restore" \
  --db-snapshot-identifier "${STACK}-db-YYYYMMDD" \
  --db-instance-class db.t4g.micro \
  --db-subnet-group-name "${STACK}-db-subnets" \
  --vpc-security-group-ids "$DB_SG" \
  --no-publicly-accessible

aws rds wait db-instance-available --db-instance-identifier "${STACK}-db-restore"
```

Restores create a **new endpoint**. To use it, update `DATABASE_URL`, restart
the app, run the smoke test, then delete the temporary instance.

### 10.2 S3

Versioning is enabled, so an overwritten or deleted object can be recovered.
Lifecycle expires noncurrent versions after 30 days.

Recover a deleted object:

1. In the S3 console, enable **Show versions**.
2. Find the object; delete markers appear beside prior versions.
3. Remove the delete marker (this restores the object).
4. For an overwritten object, download the desired version and upload it again,
   or use `aws s3api get-object --version-id ...`.

### 10.3 Configuration and secrets

- Keep an encrypted copy of `/etc/letgo-marketplace.env` in the team password
  manager. Do not store it in Git or an unencrypted laptop folder.
- Record the S3 bucket name, DB endpoint, Elastic IP, hosted zone and
  certificate expiry in the operations notes.
- Certbot renews automatically. Monitor the expiry date as a backup check.

### 10.4 Restore drill

A backup is not real until it has been restored. Once per semester:

1. Restore the latest RDS snapshot to a temporary instance.
2. Point a local or staging app at it and check `/api/health`, sign-in and a
   listing page.
3. Restore one deleted S3 object from a previous version.
4. Record the elapsed time in the operations log.

---

## Phase 11 — Deploying updates and rolling back

### 11.1 Build a new release

```bash
cd /opt/letgo-marketplace
RELEASE=$(date -u +%Y%m%d%H%M%S)
sudo -u letgo mkdir -p "releases/$RELEASE"
sudo -u letgo -H git clone <YOUR_REPO_URL> "releases/$RELEASE"

sudo -u letgo -H bash -euc "
  cd /opt/letgo-marketplace/releases/$RELEASE
  git checkout <RELEASE_TAG>
  npm ci --include=dev
  npm audit
  npm audit --omit=dev
  npm run build
  ln -s /etc/letgo-marketplace.env .env
  npm run db:deploy
  SEED_DEMO=false ADMIN_EMAIL= npm run db:seed
"
```

Then switch and restart:

```bash
sudo ln -sfn "/opt/letgo-marketplace/releases/$RELEASE" /opt/letgo-marketplace/current
sudo systemctl restart letgo-marketplace
curl -fsS "https://${APP_DOMAIN}/api/health"
```

If the health check fails, switch back immediately:

```bash
sudo ln -sfn "/opt/letgo-marketplace/releases/<PREVIOUS_RELEASE>" /opt/letgo-marketplace/current
sudo systemctl restart letgo-marketplace
curl -fsS "https://${APP_DOMAIN}/api/health"
```

Keep the last two releases and prune older ones after a successful soak period.

### 11.2 Migration rules

- `prisma migrate deploy` only.
- Write migrations to be **backward compatible** for one release: add columns
  as nullable or with defaults; do not drop or rename a column until the old
  code is gone. This keeps rollback and the restart window safe.
- Never edit an applied migration. Add a new one.
- If a migration is destructive or fails halfway, rollback may require restoring
  the pre-deploy snapshot. Know that before you start.
- Do not use `prisma migrate dev` or `prisma db push` in production.
  Run `npm run db:seed` only for required categories, with `SEED_DEMO=false`
  and no bootstrap administrator values.

### 11.3 Post-deploy check

```bash
curl -fsS "https://${APP_DOMAIN}/api/health"
curl -sI "https://${APP_DOMAIN}" | grep -i content-security-policy
sudo systemctl status letgo-marketplace --no-pager
sudo tail -n 50 /var/log/letgo-marketplace/error.log
```

Then sign in, open a listing, upload an image and check the admin dashboard.
Keep the previous release on disk until those checks pass.

---

## Phase 12 — Security and operations checklist

### 12.1 Deployment security

- [ ] RDS is **not publicly accessible**; the DB security group only accepts
      5432 from the app security group.
- [ ] No inbound SSH rule. Access is through Session Manager.
- [ ] EC2 metadata requires **IMDSv2** (`HttpTokens=required`).
- [ ] S3 Block Public Access is on. Images are served by CloudFront OAC or
      presigned URLs.
- [ ] No IAM access keys exist on the instance or in the repository.
- [ ] `/etc/letgo-marketplace.env` is `0600`, owned by `letgo`; secrets are not in
      Git.
- [ ] `APP_URL` is the exact HTTPS origin; cookies are `Secure`, `HttpOnly` and
      `SameSite=Lax`.
- [ ] TLS is valid and HTTP redirects to HTTPS. For temporary domains do not
      serve a long HSTS policy or preload them.
- [ ] `SEED_DEMO=false`; no demo accounts exist in production.
- [ ] `REQUIRE_EMAIL_VERIFICATION=true` and SMTP is confirmed working.
- [ ] `ALLOWED_EMAIL_DOMAINS` is set if the marketplace is campus-only.
- [ ] CloudWatch alarms have a confirmed SNS subscription.
- [ ] RDS automated backups and deletion protection are enabled.
- [ ] A restore has been tested, not just configured.
- [ ] Administrative accounts use unique passwords and are reviewed each term.
- [ ] `npm audit` and dependency updates are part of the maintenance schedule.

### 12.2 Routine operations

Weekly:

```bash
df -h /
sudo systemctl status letgo-marketplace nginx --no-pager
sudo tail -n 100 /var/log/letgo-marketplace/error.log
aws cloudwatch describe-alarms --state-value ALARM \
  --query 'MetricAlarms[].AlarmName' --output text
```

Monthly:

- Apply OS security updates (`sudo apt update && sudo apt upgrade`), then reboot
  during a quiet window and re-run the smoke test.
- Review admin accounts and open reports.
- Confirm the latest RDS snapshot exists.
- Check S3 storage growth and CloudWatch costs.
- Review Nginx 5xx and app error logs for recurring issues.

### 12.3 Rotating the database password

```bash
psql -X -W "host=$DB_ENDPOINT port=5432 dbname=letgo user=letgo_admin sslmode=verify-full sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem"
```

Use `\password letgo_app` interactively, then `\q`. Update `DATABASE_URL` in
`/etc/letgo-marketplace.env` with the percent-encoded new password, then:

```bash
sudo systemctl restart letgo-marketplace
curl -fsS "https://${APP_DOMAIN}/api/health"
```

Existing sessions remain valid because they are database-backed and unrelated to
the DB password.

### 12.4 Compromised account or key

- Suspend the user in `/admin/users`; this signs them out immediately.
- If the instance role is suspected, rotate by detaching the policy or replacing
  the role, then restart the app. There are no static keys to rotate.
- If the database password leaks, rotate it as above.
- If an SMTP credential leaks, disable it at the provider and update
  `/etc/letgo-marketplace.env`.
- Review CloudWatch Logs and CloudTrail for the affected window.

### 12.5 Single-instance caveat

Rate limiting is in-process. It protects a single EC2 instance well, but it is
not shared across multiple servers. If you add a second app server, move rate
limiting and sessions to a shared store (for example ElastiCache Redis) before
putting both behind a load balancer. The current architecture intentionally
stops at one instance.

---

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `502 Bad Gateway` from Nginx | `systemctl status letgo-marketplace`; app listening on `127.0.0.1:3000`; `HOSTNAME`/`PORT`; error log |
| `504` on upload | Nginx `client_max_body_size`; upload size limit is 5 MB per image; `proxy_read_timeout` |
| `P1001` / database unreachable | DB security group, private subnet association, RDS status, password |
| Database certificate error | Check the RDS DNS endpoint and the readable `sslrootcert` CA bundle; keep `sslmode=verify-full` |
| `prisma migrate deploy` fails on `pg_trgm` | Create the extension as the master role first (Phase 3.4) |
| `prisma migrate deploy` permission error | `letgo_app` needs `USAGE, CREATE` on schema `public` |
| Login redirect loop | `APP_URL` must match the public HTTPS origin exactly; clear cookies; check `X-Forwarded-Proto` |
| Images 403/404 | Instance role, bucket name/region, `S3_PUBLIC_BASE_URL`, CloudFront OAC, object key prefix |
| Presigned image URLs expire | Expected after one hour. Use CloudFront or shorten page cache lifetime |
| Build killed / OOM | Confirm 2 GB swap; build in CI; temporarily resize to `t3.medium` |
| `next: command not found` during build | `npm ci --include=dev`; Node.js 22.12+ on the 22 line |
| Certbot challenge fails | DNS points at the Elastic IP; port 80 open; no other server block claims the name |
| CloudWatch agent not starting | `journalctl -u amazon-cloudwatch-agent`; config JSON validity; instance role attached |
| Alarms stuck in `INSUFFICIENT_DATA` | Wrong dimensions; confirm with `aws cloudwatch list-metrics` |
| Admin creation fails | Environment file sourced; migrations applied; `ADMIN_PASSWORD` at least 12 characters |
| Session lost after deploy | `APP_URL` changed; `NEXT_PUBLIC_*` changed without rebuild; cookie domain mismatch |

Useful log commands:

```bash
sudo journalctl -u letgo-marketplace -n 100 --no-pager
sudo tail -f /var/log/letgo-marketplace/error.log
sudo tail -f /var/log/nginx/letgo-error.log
sudo tail -f /var/log/cloud-init-output.log     # first boot only
```

---

## Appendix A — Production environment reference

Complete `/etc/letgo-marketplace.env` shape. Values in angle brackets are
placeholders.

```dotenv
NODE_ENV=production
PORT=3000
HOSTNAME=127.0.0.1
APP_URL=https://<APP_DOMAIN>
DATABASE_URL="postgresql://letgo_app:<ENCODED_DB_PASSWORD>@<DB_ENDPOINT>:5432/letgo?sslmode=verify-full&sslrootcert=/etc/letgo-marketplace/certs/rds-global-bundle.pem"

NEXT_PUBLIC_APP_NAME="LetGo Marketplace"
NEXT_PUBLIC_CONTACT_EMAIL=<CONTACT_EMAIL>

REQUIRE_EMAIL_VERIFICATION=true
ALLOWED_EMAIL_DOMAINS=
# COOKIE_SECURE defaults to true when APP_URL is https://

STORAGE_DRIVER=s3
AWS_REGION=<AWS_REGION>
S3_BUCKET_NAME=<S3_BUCKET>
# Optional CloudFront domain; leave empty for presigned URLs:
S3_PUBLIC_BASE_URL=https://<IMAGE_DOMAIN>

EMAIL_DRIVER=smtp
SMTP_HOST=email-smtp.<AWS_REGION>.amazonaws.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<SES_SMTP_USER>
SMTP_PASSWORD=<SES_SMTP_PASSWORD>
EMAIL_FROM="LetGo Marketplace <no-reply@<APP_DOMAIN>>"

SEED_DEMO=false
```

Do not put `ADMIN_*` or `TEST_DATABASE_URL` in the production file.

Variables that require a rebuild when changed: `NEXT_PUBLIC_APP_NAME`,
`NEXT_PUBLIC_CONTACT_EMAIL`. Variables that require only a restart: everything
else.

---

## Appendix B — Resource inventory and cost

### B.1 Inventory

| Resource | Name / setting | Notes |
| --- | --- | --- |
| VPC | `letgo-marketplace-vpc`, `10.20.0.0/16` | 2 public + 2 private subnets, 2 AZs |
| Security groups | `letgo-marketplace-app`, `letgo-marketplace-db` | 80/443 public; 5432 app SG only |
| EC2 | `t3.small`, 30 GB gp3, Ubuntu 24.04 | Elastic IP, IMDSv2, no SSH |
| IAM role | `letgo-marketplace-ec2` | S3 prefix policy + CloudWatch + SSM |
| RDS | `letgo-marketplace-db`, PostgreSQL 16, `db.t4g.micro` | Private, 20 GB gp3, 14-day backups |
| S3 | `letgo-marketplace-images-<account>` | BPA on, SSE, versioned, lifecycle |
| CloudFront | optional `images.<domain>` | OAC, ACM cert in us-east-1 |
| CloudWatch | 4 log groups, 5–7 alarms, SNS topic | 30-day retention |
| Nginx | TLS via Certbot | reverse proxy to `127.0.0.1:3000` |
| systemd | `letgo-marketplace.service` | restart always, hardening enabled |

### B.2 Approximate monthly cost

Prices vary by region and change over time; verify in the AWS pricing calculator.

| Item | Configuration | Approx. |
| --- | --- | --- |
| EC2 | `t3.small`, 730 h | $15 |
| EBS | 30 GB gp3 | $2–3 |
| Elastic IP | attached | $0 |
| RDS | `db.t4g.micro`, 20 GB gp3, backups | $18–25 |
| S3 | 10 GB + requests | $1–3 |
| CloudFront | optional, low traffic | $1–5 |
| CloudWatch | logs, metrics, alarms | $2–6 |
| Route 53 | hosted zone + optional health check | $1–2 |
| **Total** | | **~$40–60/month** |

A `t3.micro` and a smaller backup window reduce the bill for a pilot, but build
times and memory headroom suffer. Do not run the Next.js build on a `t3.micro`
without swap.

---

## What this runbook intentionally does not include

Autoscaling, multi-AZ application servers, a load balancer, WAF, a managed
container platform, a CDN for HTML, or multi-region disaster recovery. Those add
operational cost and complexity that a single-campus MVP does not need. Add them
when traffic, uptime requirements or a security review justify the change.
