import { PrismaClient, Prisma } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { appConfig } from "../src/config/app";

const prisma = new PrismaClient();

const ARGON_OPTIONS = {
  algorithm: 2, // Argon2id
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

const DEMO_EMAIL_DOMAIN = "demo.umat.local";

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
    key: "ama",
    name: "Ama Mensah",
    email: `ama@${DEMO_EMAIL_DOMAIN}`,
    whatsappNumber: "+233244123456",
    institution: appConfig.institution,
  },
  {
    key: "kofi",
    name: "Kofi Boateng",
    email: `kofi@${DEMO_EMAIL_DOMAIN}`,
    whatsappNumber: "+233551234567",
    institution: appConfig.institution,
  },
  {
    key: "akosua",
    name: "Akosua Owusu",
    email: `akosua@${DEMO_EMAIL_DOMAIN}`,
    whatsappNumber: "+233201234567",
    institution: appConfig.institution,
  },
];

const demoListings: DemoListing[] = [
  {
    sellerKey: "ama",
    title: "Casio FX-991EX Classwiz scientific calculator",
    description:
      "Original Casio Classwiz calculator used for one semester. All keys work perfectly, screen is clear and the slide cover is included. Ideal for engineering and science courses.",
    categorySlug: "calculators-lab-equipment",
    listingType: "SALE",
    price: "120.00",
    condition: "LIKE_NEW",
    collectionLocation: "Main library entrance, UMaT campus",
    status: "AVAILABLE",
    image: "/demo/calculators.svg",
    daysAgo: 1,
    viewCount: 34,
  },
  {
    sellerKey: "kofi",
    title: "Fundamentals of Physics (Halliday & Resnick)",
    description:
      "Tenth edition physics textbook in good condition. A few highlighted sections in the first three chapters, otherwise clean. Great companion for first-year physics.",
    categorySlug: "textbooks-study-materials",
    listingType: "SALE",
    price: "85.00",
    condition: "GOOD",
    collectionLocation: "Student centre, ground floor",
    status: "AVAILABLE",
    image: "/demo/textbooks.svg",
    daysAgo: 2,
    viewCount: 51,
  },
  {
    sellerKey: "akosua",
    title: "Mini rechargeable electric fan",
    description:
      "Small USB-rechargeable desk fan with three speed settings. Works well in a hostel room and holds charge for several hours. Selling because I am moving out.",
    categorySlug: "kitchen-home",
    listingType: "SALE",
    price: "45.00",
    condition: "GOOD",
    collectionLocation: "Hostel block B reception",
    status: "AVAILABLE",
    image: "/demo/kitchen.svg",
    daysAgo: 1,
    viewCount: 22,
  },
  {
    sellerKey: "kofi",
    title: "Engineering drawing set with clip board",
    description:
      "Complete drawing set including compass, set squares, protractor, scale rule and A3 clip board. Everything is in working order. Free to a first-year student who needs it.",
    categorySlug: "stationery-art",
    listingType: "FREE",
    condition: "GOOD",
    collectionLocation: "Engineering block reception",
    status: "AVAILABLE",
    image: "/demo/stationery.svg",
    daysAgo: 3,
    viewCount: 67,
  },
  {
    sellerKey: "ama",
    title: "HP EliteBook 840 G5 laptop",
    description:
      "Core i5, 8GB RAM, 256GB SSD. Battery lasts about four hours. Minor scratch on the lid, screen and keyboard are in excellent condition. Charger included. Reserved pending collection.",
    categorySlug: "electronics",
    listingType: "SALE",
    price: "2200.00",
    condition: "GOOD",
    collectionLocation: "Administration block car park",
    status: "RESERVED",
    image: "/demo/electronics.svg",
    daysAgo: 4,
    viewCount: 143,
  },
  {
    sellerKey: "akosua",
    title: "Wooden study desk",
    description:
      "Sturdy wooden desk with two drawers, about 100cm wide. Some signs of use on the top surface but very stable. Collection only — bring a friend to help carry it.",
    categorySlug: "furniture",
    listingType: "SALE",
    price: "180.00",
    condition: "FAIR",
    collectionLocation: "UMaT hostel, block C",
    status: "AVAILABLE",
    image: "/demo/furniture.svg",
    daysAgo: 5,
    viewCount: 38,
  },
  {
    sellerKey: "kofi",
    title: "White laboratory coat (size M)",
    description:
      "Cotton laboratory coat, size medium. Washed and ready to wear. Used for one practical session only. Suitable for engineering, chemistry and materials labs.",
    categorySlug: "clothing-accessories",
    listingType: "SALE",
    price: "40.00",
    condition: "LIKE_NEW",
    collectionLocation: "Engineering block, room 12",
    status: "AVAILABLE",
    image: "/demo/clothing.svg",
    daysAgo: 6,
    viewCount: 18,
  },
  {
    sellerKey: "ama",
    title: "Adjustable dumbbell set (2 x 10kg)",
    description:
      "Pair of adjustable dumbbells with plates included. Great for hostel workouts. One locking ring is slightly stiff but still works. Sold — thanks for the interest.",
    categorySlug: "sports-fitness",
    listingType: "SALE",
    price: "150.00",
    condition: "GOOD",
    collectionLocation: "Sports complex entrance",
    status: "SOLD",
    image: "/demo/sports.svg",
    daysAgo: 12,
    viewCount: 74,
  },
  {
    sellerKey: "akosua",
    title: "1.7L electric kettle",
    description:
      "Stainless steel electric kettle with automatic shut-off. Heats water quickly and has no leaks. Selling because I now share a kitchen with a built-in kettle.",
    categorySlug: "kitchen-home",
    listingType: "SALE",
    price: "60.00",
    condition: "GOOD",
    collectionLocation: "Student centre, ground floor",
    status: "AVAILABLE",
    image: "/demo/kitchen.svg",
    daysAgo: 2,
    viewCount: 29,
  },
  {
    sellerKey: "ama",
    title: "Engineering Mathematics revision textbook",
    description:
      "Combined engineering mathematics textbook with worked examples and past question-style exercises. Some notes in pencil. Free to anyone who will actually use it.",
    categorySlug: "textbooks-study-materials",
    listingType: "FREE",
    condition: "FAIR",
    collectionLocation: "Main library entrance, UMaT campus",
    status: "AVAILABLE",
    image: "/demo/textbooks.svg",
    daysAgo: 4,
    viewCount: 45,
  },
  {
    sellerKey: "kofi",
    title: "USB-C fast charger (65W)",
    description:
      "Compact 65W USB-C charger with one USB-C and one USB-A port. Works with laptops and phones. Includes a short USB-C cable. Selling because I bought a larger dock.",
    categorySlug: "electronics",
    listingType: "SALE",
    price: "35.00",
    condition: "GOOD",
    collectionLocation: "Main gate, UMaT campus",
    status: "AVAILABLE",
    image: "/demo/electronics.svg",
    daysAgo: 1,
    viewCount: 16,
  },
  {
    sellerKey: "akosua",
    title: "Warm LED desk lamp",
    description:
      "Battery and USB powered LED desk lamp with adjustable brightness. Perfect for late-night reading. Free to a student who needs it — I have a new one.",
    categorySlug: "furniture",
    listingType: "FREE",
    condition: "GOOD",
    collectionLocation: "Hostel block B reception",
    status: "AVAILABLE",
    image: "/demo/furniture.svg",
    daysAgo: 3,
    viewCount: 31,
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
  const amaId = userIds.get("ama");
  if (amaId && createdIds.length >= 3) {
    for (const listingId of [createdIds[1], createdIds[2]]) {
      await prisma.favourite.upsert({
        where: { userId_listingId: { userId: amaId, listingId } },
        update: {},
        create: { userId: amaId, listingId },
      });
    }
  }

  // One open report so the moderation console has something to review.
  const akosuaId = userIds.get("akosua");
  const reportedListingId = createdIds[1];
  if (akosuaId && reportedListingId) {
    await prisma.report.create({
      data: {
        reporterId: akosuaId,
        listingId: reportedListingId,
        reason: "MISLEADING",
        description:
          "Demo report: the edition shown in the photo looks different from the description. Please review.",
      },
    });
  }

  console.log(
    `✓ Demo data ready: ${demoUsers.length} students, ${createdIds.length} listings, 2 saved items, 1 open report`,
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
  console.log("Seeding UMaT Exchange…");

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
