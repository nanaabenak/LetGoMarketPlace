import { appUrl } from "@/lib/env";
import { appConfig } from "@/config/app";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/**
 * Returns a WhatsApp click-to-chat URL only when an authenticated buyer
 * explicitly requests contact. The seller's number is never rendered into
 * public pages or API payloads before this point.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return jsonError("Request rejected.", 403);
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError("Sign in to contact the seller.", 401);
  }

  const limited = rateLimit(`whatsapp:${user.id}`, 30, 60 * 60 * 1000);
  if (!limited.success) {
    return jsonError("Too many contact attempts. Please try again later.", 429);
  }

  const { id } = await params;
  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      status: true,
      sellerId: true,
      deletedAt: true,
      seller: {
        select: {
          status: true,
          whatsappContactEnabled: true,
          whatsappNumber: true,
        },
      },
    },
  });

  if (!listing || listing.deletedAt || listing.status === "REMOVED") {
    return jsonError("This listing is no longer available.", 404);
  }
  if (listing.sellerId === user.id) {
    return jsonError("This is your own listing.", 400);
  }
  if (listing.status === "SOLD") {
    return jsonError("This item has been marked as sold.", 409);
  }
  if (listing.seller.status !== "ACTIVE") {
    return jsonError("This listing is no longer available.", 404);
  }
  if (
    !listing.seller.whatsappContactEnabled ||
    !listing.seller.whatsappNumber
  ) {
    return jsonError(
      "This seller has not enabled WhatsApp contact. You can save the item and check back later.",
      409,
    );
  }

  const message = buildWhatsAppMessage({
    itemTitle: listing.title,
    listingUrl: `${appUrl()}/listings/${listing.id}`,
    appName: appConfig.name,
  });
  const url = buildWhatsAppUrl(listing.seller.whatsappNumber, message);

  return Response.json(
    { url },
    { headers: { "Cache-Control": "no-store" } },
  );
}
