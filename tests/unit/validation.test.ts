import { describe, expect, it } from "vitest";
import {
  listingSchema,
  loginSchema,
  registerSchema,
  reportSchema,
} from "@/lib/validation/schemas";

const validListing = {
  title: "Casio FX-991EX calculator",
  description: "Used for one semester, all keys work and the cover is included.",
  categoryId: "cat_1",
  listingType: "SALE" as const,
  price: "120.00",
  condition: "GOOD" as const,
  collectionLocation: "Main library entrance",
  imageKeys: [],
};

describe("listingSchema", () => {
  it("accepts a valid sale listing", () => {
    expect(listingSchema.safeParse(validListing).success).toBe(true);
  });

  it("accepts a free listing without a price", () => {
    const result = listingSchema.safeParse({
      ...validListing,
      listingType: "FREE",
      price: "",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a sale listing without a price", () => {
    const result = listingSchema.safeParse({ ...validListing, price: "" });
    expect(result.success).toBe(false);
  });

  it("rejects a zero price", () => {
    const result = listingSchema.safeParse({ ...validListing, price: "0" });
    expect(result.success).toBe(false);
  });

  it("rejects prices with more than two decimals", () => {
    const result = listingSchema.safeParse({ ...validListing, price: "12.345" });
    expect(result.success).toBe(false);
  });

  it("rejects a very short description", () => {
    const result = listingSchema.safeParse({
      ...validListing,
      description: "Too short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects more than five images", () => {
    const result = listingSchema.safeParse({
      ...validListing,
      imageKeys: Array.from(
        { length: 6 },
        (_, index) => `listings/user_1/image-${index}.jpg`,
      ),
    });
    expect(result.success).toBe(false);
  });

  it("rejects image keys outside the listing namespace", () => {
    for (const key of [
      "avatars/user_1/photo.jpg",
      "listings/other_user/photo.jpg/../x.jpg",
      "listings/user_1/photo.gif",
    ]) {
      const result = listingSchema.safeParse({
        ...validListing,
        imageKeys: [key],
      });
      expect(result.success).toBe(false);
    }
  });
});

describe("registerSchema", () => {
  const base = {
    name: "Ama Mensah",
    email: "AMA@Example.com",
    password: "Passw0rd!",
    confirmPassword: "Passw0rd!",
    institution: "UMaT",
    whatsappNumber: "",
    whatsappContactEnabled: false,
    whatsappConsent: false,
  };

  it("lowercases email addresses", () => {
    const result = registerSchema.parse(base);
    expect(result.email).toBe("ama@example.com");
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      ...base,
      confirmPassword: "Different1",
    });
    expect(result.success).toBe(false);
  });

  it("requires a number and consent when WhatsApp contact is enabled", () => {
    expect(
      registerSchema.safeParse({ ...base, whatsappContactEnabled: true }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        ...base,
        whatsappNumber: "0244123456",
        whatsappContactEnabled: true,
      }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        ...base,
        whatsappNumber: "0244123456",
        whatsappContactEnabled: true,
        whatsappConsent: true,
      }).success,
    ).toBe(true);
  });

  it("enforces password strength", () => {
    for (const password of ["short1", "allletters", "12345678"]) {
      expect(
        registerSchema.safeParse({
          ...base,
          password,
          confirmPassword: password,
        }).success,
      ).toBe(false);
    }
  });
});

describe("loginSchema", () => {
  it("accepts a normal sign-in payload", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "x" }).success,
    ).toBe(true);
  });
});

describe("reportSchema", () => {
  it("accepts a report with a reason", () => {
    expect(
      reportSchema.safeParse({ listingId: "l1", reason: "SUSPICIOUS" }).success,
    ).toBe(true);
  });

  it("requires details for OTHER", () => {
    expect(
      reportSchema.safeParse({ listingId: "l1", reason: "OTHER" }).success,
    ).toBe(false);
    expect(
      reportSchema.safeParse({
        listingId: "l1",
        reason: "OTHER",
        description: "The seller is asking for a deposit before viewing.",
      }).success,
    ).toBe(true);
  });
});
