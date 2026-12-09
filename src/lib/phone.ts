/**
 * Phone number normalisation for WhatsApp contact.
 *
 * Ghanaian local numbers (e.g. 024 412 3456) are converted to E.164
 * (+233244123456). International numbers written in E.164 are accepted so the
 * platform can be adapted to institutions outside Ghana.
 */

export type PhoneValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

const GHANA_MOBILE_PREFIXES = new Set([
  "20",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "29",
  "50",
  "53",
  "54",
  "55",
  "56",
  "57",
  "58",
  "59",
]);

export function normalizePhoneNumber(input: string): string | null {
  if (!input) return null;
  let value = input.trim().replace(/[\s\-().]/g, "");
  if (!value) return null;

  if (value.startsWith("00")) value = `+${value.slice(2)}`;

  if (value.startsWith("+")) {
    const digits = value.slice(1);
    if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
    return `+${digits}`;
  }

  if (!/^\d+$/.test(value)) return null;

  // Ghana country code written without a plus sign.
  if (value.startsWith("233") && value.length === 12) {
    return `+${value}`;
  }

  // Local Ghanaian format with a trunk zero: 0XXXXXXXXX.
  if (value.length === 10 && value.startsWith("0")) {
    return `+233${value.slice(1)}`;
  }

  // Ghana mobile number without trunk zero: 24XXXXXXX.
  if (value.length === 9 && GHANA_MOBILE_PREFIXES.has(value.slice(0, 2))) {
    return `+233${value}`;
  }

  // Otherwise treat 8–15 digits as an international number missing a plus.
  if (/^[1-9]\d{7,14}$/.test(value)) return `+${value}`;

  return null;
}

export function validatePhoneNumber(
  input: string | null | undefined,
  options: { required?: boolean } = {},
): PhoneValidationResult {
  if (!input || !input.trim()) {
    if (options.required) {
      return {
        ok: false,
        error: "Enter a WhatsApp number so buyers can contact you.",
      };
    }
    return { ok: true, value: "" };
  }
  const normalized = normalizePhoneNumber(input);
  if (!normalized) {
    return {
      ok: false,
      error:
        "Enter a valid phone number in international format, for example +1 415 555 0101.",
    };
  }
  return { ok: true, value: normalized };
}

/** Returns only the digits required by wa.me, e.g. 233244123456. */
export function whatsappDigits(e164: string): string {
  return e164.replace(/\D/g, "");
}

/** Displays a number in a readable form, e.g. +233 24 412 3456. */
export function formatPhoneNumber(e164: string): string {
  if (e164.startsWith("+233") && e164.length === 13) {
    return `+233 ${e164.slice(4, 6)} ${e164.slice(6, 9)} ${e164.slice(9)}`;
  }
  return e164;
}
