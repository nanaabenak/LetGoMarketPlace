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
  name: process.env.NEXT_PUBLIC_APP_NAME || "LetGo",
  shortName: "LetGo",
  institution: "LetGo Marketplace",
  institutionShort: "LetGo",
  campus: "Buy & sell locally",
  tagline: "Buy, sell and give away in your local community.",
  description:
    "A general marketplace for electronics, furniture, cars, fashion, home goods and more. Find great deals near you or sell the things you no longer need.",
  logoPath: "/logo.svg",
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@letgomarketplace.com",
  supportNote: "Buy and sell with people near you.",
  brand: {
    50: "#f7f7f5",
    100: "#eceae4",
    200: "#d6d3c9",
    300: "#aca797",
    400: "#7d786a",
    500: "#565149",
    600: "#3b362e",
    700: "#2c2820",
    800: "#1f1b15",
    900: "#14110c",
    950: "#0a0806",
  } as BrandPalette,
  accent: {
    light: "#fbf1cf",
    DEFAULT: "#c9a227",
    dark: "#8a6d1f",
  },
  categories: [
    {
      name: "Electronics",
      slug: "electronics",
      description: "Phones, laptops, TVs, headphones, cameras and gadgets.",
      icon: "Smartphone",
      sortOrder: 1,
    },
    {
      name: "Furniture",
      slug: "furniture",
      description: "Sofas, tables, beds, chairs, desks and shelving.",
      icon: "Armchair",
      sortOrder: 2,
    },
    {
      name: "Home & Garden",
      slug: "home-garden",
      description: "Decor, tools, plants and everything for your home.",
      icon: "House",
      sortOrder: 3,
    },
    {
      name: "Cars & Vehicles",
      slug: "cars-vehicles",
      description: "Cars, motorbikes, bicycles, scooters and parts.",
      icon: "Car",
      sortOrder: 4,
    },
    {
      name: "Fashion & Accessories",
      slug: "fashion-accessories",
      description: "Clothing, shoes, bags, watches and jewellery.",
      icon: "Shirt",
      sortOrder: 5,
    },
    {
      name: "Appliances",
      slug: "appliances",
      description: "Fridges, microwaves, washers, kettles and small appliances.",
      icon: "CookingPot",
      sortOrder: 6,
    },
    {
      name: "Sports & Outdoors",
      slug: "sports-outdoors",
      description: "Fitness gear, bikes, camping and outdoor equipment.",
      icon: "Dumbbell",
      sortOrder: 7,
    },
    {
      name: "Toys, Games & Hobbies",
      slug: "toys-games-hobbies",
      description: "Consoles, video games, board games, toys and collectibles.",
      icon: "Gamepad2",
      sortOrder: 8,
    },
    {
      name: "Baby & Kids",
      slug: "baby-kids",
      description: "Strollers, car seats, clothing and kids' essentials.",
      icon: "Baby",
      sortOrder: 9,
    },
    {
      name: "Books, Movies & Music",
      slug: "books-movies-music",
      description: "Books, vinyl, instruments, films and media.",
      icon: "BookOpen",
      sortOrder: 10,
    },
    {
      name: "Everything Else",
      slug: "everything-else",
      description: "Anything useful that does not fit another category.",
      icon: "Package",
      sortOrder: 11,
    },
  ] as CategoryConfig[],
  defaultCollectionGuidance:
    "Agree on a safe, public meeting place — for example a busy shopping centre, a cafe or a police station car park — and meet during daylight hours.",
  listingPageSize: 12,
  maxImagesPerListing: 5,
  maxImageBytes: 5 * 1024 * 1024,
  allowedImageMimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

export type AppConfig = typeof appConfig;
