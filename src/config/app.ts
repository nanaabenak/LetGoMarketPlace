/**
 * Central application configuration.
 *
 * Rebranding for another institution should mostly require changes here:
 * name, institution, logo, contact email, brand palette, categories and
 * collection guidance. Values marked `NEXT_PUBLIC_` can be overridden with
 * environment variables without rebuilding the source.
 */
export type BrandPalette = {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
  950: string;
};

export type CategoryConfig = {
  name: string;
  slug: string;
  description: string;
  icon: string;
  sortOrder: number;
};

export const appConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "UMaT Exchange",
  shortName: "UMaT Exchange",
  institution: "University of Mines and Technology",
  institutionShort: "UMaT",
  campus: "Tarkwa, Ghana",
  tagline: "Buy, sell and give away within your campus community.",
  description:
    "A student marketplace for textbooks, electronics, calculators, furniture and more. Find affordable essentials or pass on things you no longer need.",
  logoPath: "/logo.svg",
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL || "exchange@umat.edu.gh",
  supportNote: "Run by students, for students.",
  brand: {
    50: "#f0f7f3",
    100: "#dcefe4",
    200: "#b9dec9",
    300: "#8cc6a8",
    400: "#59a883",
    500: "#378b66",
    600: "#246f51",
    700: "#1e5942",
    800: "#1b4836",
    900: "#173b2d",
    950: "#0b2118",
  } as BrandPalette,
  accent: {
    light: "#fef3c7",
    DEFAULT: "#f0a733",
    dark: "#b45309",
  },
  categories: [
    {
      name: "Textbooks & Study Materials",
      slug: "textbooks-study-materials",
      description: "Course books, past questions, notes and revision guides.",
      icon: "BookOpen",
      sortOrder: 1,
    },
    {
      name: "Electronics",
      slug: "electronics",
      description: "Laptops, phones, headphones, chargers and accessories.",
      icon: "Laptop",
      sortOrder: 2,
    },
    {
      name: "Calculators & Lab Equipment",
      slug: "calculators-lab-equipment",
      description: "Scientific calculators, drawing sets and lab essentials.",
      icon: "Calculator",
      sortOrder: 3,
    },
    {
      name: "Furniture",
      slug: "furniture",
      description: "Desks, chairs, shelves and hostel room essentials.",
      icon: "Armchair",
      sortOrder: 4,
    },
    {
      name: "Clothing & Accessories",
      slug: "clothing-accessories",
      description: "Everyday wear, shoes, bags and campus gear.",
      icon: "Shirt",
      sortOrder: 5,
    },
    {
      name: "Kitchen & Home",
      slug: "kitchen-home",
      description: "Cookware, kettles, fans and small appliances.",
      icon: "CookingPot",
      sortOrder: 6,
    },
    {
      name: "Sports & Fitness",
      slug: "sports-fitness",
      description: "Sports gear, gym items and outdoor equipment.",
      icon: "Dumbbell",
      sortOrder: 7,
    },
    {
      name: "Stationery & Art",
      slug: "stationery-art",
      description: "Notebooks, pens, drawing materials and art supplies.",
      icon: "Pencil",
      sortOrder: 8,
    },
    {
      name: "Other",
      slug: "other",
      description: "Anything useful that does not fit another category.",
      icon: "Package",
      sortOrder: 9,
    },
  ] as CategoryConfig[],
  defaultCollectionGuidance:
    "Agree on a safe, public meeting point on campus — for example the main library entrance or the student centre — and meet during daylight hours.",
  listingPageSize: 12,
  maxImagesPerListing: 5,
  maxImageBytes: 5 * 1024 * 1024,
  allowedImageMimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

export type AppConfig = typeof appConfig;
