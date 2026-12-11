import { Prisma } from "../src/generated/prisma/client";
import { createPrismaClient } from "../src/lib/prisma-client";
import { hash } from "@node-rs/argon2";
import { appConfig } from "../src/config/app";

const prisma = createPrismaClient();

const ARGON_OPTIONS = {
  algorithm: 2, // Argon2id
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

const DEMO_EMAIL_DOMAIN = "demo.letgo.local";

type DemoUser = {
  key: string;
  name: string;
  email: string;
  whatsappNumber: string;
  institution: string;
};

type DemoListing = {
  sellerKey: string;
  title: string;
  description: string;
  categorySlug: string;
  listingType: "SALE" | "FREE";
  price?: string;
  condition: "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
  collectionLocation: string;
  status: "AVAILABLE" | "RESERVED" | "SOLD";
  image: string;
  daysAgo: number;
  viewCount: number;
};

const demoUsers: DemoUser[] = [
  {
    key: "alex",
    name: "Alex Carter",
    email: `alex@${DEMO_EMAIL_DOMAIN}`,
    whatsappNumber: "+14155550101",
    institution: "Brooklyn, NY",
  },
  {
    key: "maria",
    name: "Maria Lopez",
    email: `maria@${DEMO_EMAIL_DOMAIN}`,
    whatsappNumber: "+14155550102",
    institution: "Austin, TX",
  },
  {
    key: "sam",
    name: "Sam Okafor",
    email: `sam@${DEMO_EMAIL_DOMAIN}`,
    whatsappNumber: "+14155550103",
    institution: "Chicago, IL",
  },
];

const demoListings: DemoListing[] = [
  {
    sellerKey: "alex",
    title: "Apple iPhone 13 128GB — Unlocked",
    description:
      "iPhone 13 in excellent condition, unlocked for any carrier. Battery health 92%. Always kept in a case with a screen protector, so no scratches or dents. Comes with the original box and a charging cable.",
    categorySlug: "electronics",
    listingType: "SALE",
    price: "420.00",
    condition: "LIKE_NEW",
    collectionLocation: "Downtown, near Central Station",
    status: "AVAILABLE",
    image: "/demo/iphone.jpg",
    daysAgo: 1,
    viewCount: 143,
  },
  {
    sellerKey: "maria",
    title: "MacBook Air M1 13-inch (2020)",
    description:
      "MacBook Air with the M1 chip, 8GB RAM and 256GB SSD. Super fast and silent. A couple of light marks on the bottom but the screen and keyboard are flawless. Charger included. Reserved pending collection.",
    categorySlug: "electronics",
    listingType: "SALE",
    price: "650.00",
    condition: "GOOD",
    collectionLocation: "Westside Mall car park",
    status: "RESERVED",
    image: "/demo/laptop.jpg",
    daysAgo: 4,
    viewCount: 210,
  },
  {
    sellerKey: "sam",
    title: "Sony WH-1000XM4 Noise-Cancelling Headphones",
    description:
      "Industry-leading noise cancellation and amazing sound. Barely used, no wear on the ear cups. Includes the carrying case, charging cable and airplane adapter.",
    categorySlug: "electronics",
    listingType: "SALE",
    price: "180.00",
    condition: "LIKE_NEW",
    collectionLocation: "Riverside Cafe",
    status: "AVAILABLE",
    image: "/demo/headphones.jpg",
    daysAgo: 2,
    viewCount: 88,
  },
  {
    sellerKey: "maria",
    title: "Grey 3-Seater Fabric Sofa",
    description:
      "Comfortable three-seater sofa in a neutral grey fabric. From a smoke-free, pet-free home. Minor wear on the seat cushions but very sturdy. Collection only — bring a friend and a van.",
    categorySlug: "furniture",
    listingType: "SALE",
    price: "250.00",
    condition: "GOOD",
    collectionLocation: "Northgate apartments, lobby",
    status: "AVAILABLE",
    image: "/demo/sofa.jpg",
    daysAgo: 3,
    viewCount: 64,
  },
  {
    sellerKey: "alex",
    title: "Solid Oak Dining Table",
    description:
      "Solid oak dining table, seats six comfortably. Some rings and marks on the top from years of use, but incredibly stable and well built. Would look great sanded and re-oiled. Collection only.",
    categorySlug: "furniture",
    listingType: "SALE",
    price: "300.00",
    condition: "FAIR",
    collectionLocation: "Eastside storage units",
    status: "AVAILABLE",
    image: "/demo/table.jpg",
    daysAgo: 5,
    viewCount: 38,
  },
  {
    sellerKey: "sam",
    title: 'Trek Marlin 27.5" Mountain Bike',
    description:
      "Hardtail mountain bike with 21 gears and hydraulic disc brakes. Recently serviced with new brake pads and a fresh chain. A few paint chips on the frame. Great for trails or commuting.",
    categorySlug: "cars-vehicles",
    listingType: "SALE",
    price: "220.00",
    condition: "GOOD",
    collectionLocation: "City Park main gate",
    status: "AVAILABLE",
    image: "/demo/bike.jpg",
    daysAgo: 2,
    viewCount: 97,
  },
  {
    sellerKey: "alex",
    title: "Adjustable Dumbbell Set (2 × 25 lb)",
    description:
      "Pair of adjustable dumbbells with plates and locking collars included. Perfect for a home gym. One collar is slightly stiff but fully usable. Sold — thanks for all the interest!",
    categorySlug: "sports-outdoors",
    listingType: "SALE",
    price: "120.00",
    condition: "GOOD",
    collectionLocation: "Community gym entrance",
    status: "SOLD",
    image: "/demo/dumbbell.jpg",
    daysAgo: 12,
    viewCount: 74,
  },
  {
    sellerKey: "maria",
    title: "Leather Biker Jacket (Men's M)",
    description:
      "Genuine leather biker jacket, size medium. Worn only a handful of times, no scuffs or cracks. All zips work smoothly. Selling because it no longer fits me.",
    categorySlug: "fashion-accessories",
    listingType: "SALE",
    price: "75.00",
    condition: "LIKE_NEW",
    collectionLocation: "Market Square",
    status: "AVAILABLE",
    image: "/demo/jacket.jpg",
    daysAgo: 6,
    viewCount: 29,
  },
  {
    sellerKey: "sam",
    title: "Microwave Oven 900W",
    description:
      "900W microwave with multiple power levels and a defrost setting. Heats quickly and evenly, interior is clean. Selling because our new kitchen has a built-in unit.",
    categorySlug: "appliances",
    listingType: "SALE",
    price: "45.00",
    condition: "GOOD",
    collectionLocation: "Southside Plaza",
    status: "AVAILABLE",
    image: "/demo/microwave.jpg",
    daysAgo: 1,
    viewCount: 22,
  },
  {
    sellerKey: "maria",
    title: "PlayStation 4 + 2 Controllers",
    description:
      "PS4 500GB console in great working order with two DualShock 4 controllers and all cables. Factory reset and ready for a new owner. A few games available to add on if you want them.",
    categorySlug: "toys-games-hobbies",
    listingType: "SALE",
    price: "160.00",
    condition: "GOOD",
    collectionLocation: "Downtown library steps",
    status: "AVAILABLE",
    image: "/demo/playstation.jpg",
    daysAgo: 2,
    viewCount: 134,
  },
  {
    sellerKey: "alex",
    title: "Lightweight Folding Baby Stroller",
    description:
      "Compact folding stroller that opens and closes one-handed. Reclining seat, storage basket and a sun canopy. Clean and fully working. Free to a family who can use it — we've upgraded.",
    categorySlug: "baby-kids",
    listingType: "FREE",
    condition: "GOOD",
    collectionLocation: "Hillcrest community centre",
    status: "AVAILABLE",
    image: "/demo/stroller.jpg",
    daysAgo: 3,
    viewCount: 45,
  },
  {
    sellerKey: "sam",
    title: "Box of 20 Classic Novels",
    description:
      "Mixed box of around twenty classic paperback novels — a bit of everything from thrillers to literary fiction. All readable, some with creased spines. Free to a good home, collection only.",
    categorySlug: "books-movies-music",
    listingType: "FREE",
    condition: "GOOD",
    collectionLocation: "Riverside Cafe",
    status: "AVAILABLE",
    image: "/demo/books.jpg",
    daysAgo: 4,
    viewCount: 31,
  },
  {
    sellerKey: "maria",
    title: "Potted Pothos Plant",
    description:
      "Healthy, well-established pothos in a ceramic pot. Very easy to care for and great for brightening up a room. Free to a plant lover — I simply have too many now.",
    categorySlug: "home-garden",
    listingType: "FREE",
    condition: "GOOD",
    collectionLocation: "Northgate apartments, lobby",
    status: "AVAILABLE",
    image: "/demo/plant.jpg",
    daysAgo: 1,
    viewCount: 18,
  },
];

async function upsertCategories(): Promise<Map<string, string>> {
  const map = new Map<string, string>();

  for (const category of appConfig.categories) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        icon: category.icon,
        sortOrder: category.sortOrder,
        active: true,
      },
      create: {
        name: category.name,
        slug: category.slug,
        description: category.description,
        icon: category.icon,
        sortOrder: category.sortOrder,
        active: true,
      },
    });
    map.set(category.slug, record.id);
  }

  console.log(`✓ Categories ready (${map.size})`);
  return map;
}

async function bootstrapAdmin(passwordHash: string | null): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email) return;

  if (!password || password.length < 12) {
    console.warn(
      "! ADMIN_EMAIL is set but ADMIN_PASSWORD is missing or shorter than 12 characters. Admin bootstrap skipped.",
    );
    return;
  }

  const hashValue = passwordHash ?? (await hash(password, ARGON_OPTIONS));
  const name = process.env.ADMIN_NAME?.trim() || "Platform Administrator";

  await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash: hashValue,
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
    create: {
      name,
      email,
      passwordHash: hashValue,
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      institution: appConfig.institution,
    },
  });

  console.log(`✓ Administrator account ready: ${email}`);
}

async function seedDemo(categoryMap: Map<string, string>): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Refusing to seed demo data with NODE_ENV=production. Set SEED_DEMO=false and run the seed again.",
    );
  }

  const demoPassword = process.env.DEMO_PASSWORD;
  if (!demoPassword || demoPassword.length < 8) {
    throw new Error(
      "SEED_DEMO=true requires DEMO_PASSWORD with at least 8 characters. Set it in .env.",
    );
  }

  const passwordHash = await hash(demoPassword, ARGON_OPTIONS);
  const userIds = new Map<string, string>();

  for (const user of demoUsers) {
    const record = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        passwordHash,
        institution: user.institution,
        whatsappNumber: user.whatsappNumber,
        whatsappContactEnabled: true,
        whatsappConsentAt: new Date(),
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        role: "USER",
      },
      create: {
        name: user.name,
        email: user.email,
        passwordHash,
        institution: user.institution,
        whatsappNumber: user.whatsappNumber,
        whatsappContactEnabled: true,
        whatsappConsentAt: new Date(),
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        role: "USER",
      },
    });
    userIds.set(user.key, record.id);
  }

  // Remove previous demo listings (cascades images, favourites and reports)
  // so re-running the seed is predictable.
  await prisma.listing.deleteMany({
    where: { seller: { email: { in: demoUsers.map((user) => user.email) } } },
  });

  const createdIds: string[] = [];

  for (const listing of demoListings) {
    const sellerId = userIds.get(listing.sellerKey);
    const categoryId = categoryMap.get(listing.categorySlug);
    if (!sellerId || !categoryId) {
      console.warn(`! Skipping demo listing "${listing.title}" (missing data)`);
      continue;
    }

    const createdAt = new Date(
      Date.now() - listing.daysAgo * 24 * 60 * 60 * 1000,
    );

    const record = await prisma.listing.create({
      data: {
        sellerId,
        categoryId,
        title: listing.title,
        description: listing.description,
        listingType: listing.listingType,
        price:
          listing.listingType === "SALE"
            ? new Prisma.Decimal(listing.price ?? "1.00")
            : null,
        condition: listing.condition,
        collectionLocation: listing.collectionLocation,
        status: listing.status,
        viewCount: listing.viewCount,
        createdAt,
        images: {
          create: [
            {
              storageKey: `demo/${listing.sellerKey}-${slugify(listing.title)}`,
              imageUrl: listing.image,
              displayOrder: 0,
            },
          ],
        },
      },
      select: { id: true },
    });

    createdIds.push(record.id);
  }

  // A couple of saved items for the demo buyer account.
  const alexId = userIds.get("alex");
  if (alexId && createdIds.length >= 3) {
    for (const listingId of [createdIds[1], createdIds[2]]) {
      await prisma.favourite.upsert({
        where: { userId_listingId: { userId: alexId, listingId } },
        update: {},
        create: { userId: alexId, listingId },
      });
    }
  }

  // One open report so the moderation console has something to review.
  const samId = userIds.get("sam");
  const reportedListingId = createdIds[1];
  if (samId && reportedListingId) {
    await prisma.report.create({
      data: {
        reporterId: samId,
        listingId: reportedListingId,
        reason: "MISLEADING",
        description:
          "Demo report: the edition shown in the photo looks different from the description. Please review.",
      },
    });
  }

  console.log(
    `✓ Demo data ready: ${demoUsers.length} members, ${createdIds.length} listings, 2 saved items, 1 open report`,
  );
  console.log(
    `  Demo password: ${demoPassword} (accounts: ${demoUsers
      .map((user) => user.email)
      .join(", ")})`,
  );
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

async function main(): Promise<void> {
  console.log(`Seeding ${appConfig.name}…`);

  const categoryMap = await upsertCategories();
  await bootstrapAdmin(null);

  if (process.env.SEED_DEMO === "true") {
    await seedDemo(categoryMap);
  } else {
    console.log("• Demo data skipped (set SEED_DEMO=true to include it).");
  }

  console.log("Done.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
