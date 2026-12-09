import { describe, expect, it } from "vitest";
import {
  formatPhoneNumber,
  normalizePhoneNumber,
  validatePhoneNumber,
  whatsappDigits,
} from "@/lib/phone";

describe("normalizePhoneNumber", () => {
  it("converts Ghanaian local numbers with a trunk zero", () => {
    expect(normalizePhoneNumber("024 412 3456")).toBe("+233244123456");
    expect(normalizePhoneNumber("055-123-4567")).toBe("+233551234567");
    expect(normalizePhoneNumber("(020) 123 4567")).toBe("+233201234567");
  });

  it("accepts Ghanaian numbers without the trunk zero", () => {
    expect(normalizePhoneNumber("244123456")).toBe("+233244123456");
    expect(normalizePhoneNumber("551234567")).toBe("+233551234567");
  });

  it("accepts numbers with the 233 country code and no plus", () => {
    expect(normalizePhoneNumber("233244123456")).toBe("+233244123456");
  });

  it("accepts E.164 numbers and the 00 prefix", () => {
    expect(normalizePhoneNumber("+233 24 412 3456")).toBe("+233244123456");
    expect(normalizePhoneNumber("00447911123456")).toBe("+447911123456");
  });

  it("rejects empty and malformed values", () => {
    expect(normalizePhoneNumber("")).toBeNull();
    expect(normalizePhoneNumber("   ")).toBeNull();
    expect(normalizePhoneNumber("not a phone")).toBeNull();
    expect(normalizePhoneNumber("+0123")).toBeNull();
    expect(normalizePhoneNumber("12345")).toBeNull();
  });
});

describe("validatePhoneNumber", () => {
  it("returns an empty value when the field is optional and blank", () => {
    expect(validatePhoneNumber("", {})).toEqual({ ok: true, value: "" });
  });

  it("requires a number when requested", () => {
    const result = validatePhoneNumber(null, { required: true });
    expect(result.ok).toBe(false);
  });

  it("normalises a valid number", () => {
    expect(validatePhoneNumber("0244123456")).toEqual({
      ok: true,
      value: "+233244123456",
    });
  });

  it("explains invalid input", () => {
    const result = validatePhoneNumber("123");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/valid phone number/i);
  });
});

describe("whatsappDigits and formatting", () => {
  it("strips punctuation for wa.me", () => {
    expect(whatsappDigits("+233244123456")).toBe("233244123456");
  });

  it("formats Ghanaian numbers readably", () => {
    expect(formatPhoneNumber("+233244123456")).toBe("+233 24 412 3456");
    expect(formatPhoneNumber("+447911123456")).toBe("+447911123456");
  });
});
