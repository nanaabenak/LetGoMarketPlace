import { describe, expect, it } from "vitest";
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

const listingUrl = "https://exchange.umat.edu.gh/listings/abc123";

describe("buildWhatsAppMessage", () => {
  it("mentions the item, the app and the listing link", () => {
    const message = buildWhatsAppMessage({
      itemTitle: "Casio calculator",
      listingUrl,
      appName: "UMaT Exchange",
    });

    expect(message).toContain('"Casio calculator"');
    expect(message).toContain("UMaT Exchange");
    expect(message).toContain(listingUrl);
    expect(message).toContain("still available?");
  });

  it("introduces the buyer when their name is known", () => {
    const message = buildWhatsAppMessage({
      itemTitle: "Study desk",
      listingUrl,
      appName: "UMaT Exchange",
      buyerName: "Ama",
    });

    expect(message).toContain("I'm Ama");
  });
});

describe("buildWhatsAppUrl", () => {
  it("uses the digits-only number", () => {
    const url = buildWhatsAppUrl("+233244123456", "Hello");
    expect(url.startsWith("https://wa.me/233244123456?text=")).toBe(true);
  });

  it("URL-encodes line breaks and quotes", () => {
    const message = `Hello! I found your "desk" listing.\n\n${listingUrl}`;
    const url = buildWhatsAppUrl("+233244123456", message);
    const encoded = url.split("?text=")[1];

    expect(encoded).not.toContain("\n");
    expect(encoded).toContain("%0A");
    expect(decodeURIComponent(encoded)).toBe(message);
    expect(encoded).not.toContain('"');
  });

  it("never exposes the number in a non-wa.me host", () => {
    const url = new URL(buildWhatsAppUrl("+233244123456", "Hi"));
    expect(url.host).toBe("wa.me");
    expect(url.pathname).toBe("/233244123456");
  });
});
