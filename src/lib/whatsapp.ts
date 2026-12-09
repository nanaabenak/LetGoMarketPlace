import { whatsappDigits } from "./phone";

export type WhatsAppMessageInput = {
  itemTitle: string;
  listingUrl: string;
  appName: string;
  buyerName?: string;
};

/**
 * Creates the editable pre-filled WhatsApp message. Kept deliberately short
 * so buyers can add their own details before sending.
 */
export function buildWhatsAppMessage({
  itemTitle,
  listingUrl,
  appName,
  buyerName,
}: WhatsAppMessageInput): string {
  const intro = buyerName
    ? `Hello! I'm ${buyerName}. I found your "${itemTitle}" listing on ${appName}.`
    : `Hello! I found your "${itemTitle}" listing on ${appName}.`;
  return `${intro} Is it still available?\n\n${listingUrl}`;
}

/**
 * Builds a WhatsApp click-to-chat URL. The number must be E.164; the message
 * is URL-encoded so line breaks, quotes and symbols survive intact.
 */
export function buildWhatsAppUrl(e164: string, message: string): string {
  const digits = whatsappDigits(e164);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
