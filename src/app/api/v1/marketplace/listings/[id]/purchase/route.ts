import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getListingDetail, createPendingPurchase } from "@/lib/services/internal-marketplace";
import { createPaymentCheckoutSession } from "@/lib/payments";

/**
 * POST /api/v1/marketplace/listings/:id/purchase
 * Auth: Bearer <token>
 *
 * Module 63 — Section 44. Creates a real Stripe Checkout session,
 * same reused function every other real payment flow in this build
 * uses. Ownership only reassigns after Stripe's webhook confirms
 * actual payment (complete_marketplace_purchase) — never here.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const listing = await getListingDetail(authResult.auth.supabase, id);
  if (!listing) return apiError("Listing not found", 404);
  if (listing.status !== "ACTIVE") return apiError("This listing is no longer available", 400);
  if (listing.seller_id === authResult.auth.userId) return apiError("You can't buy your own listing", 400);

  const { data: purchase, error: purchaseError } = await createPendingPurchase(
    authResult.auth.supabase,
    listing.id,
    authResult.auth.userId,
    listing.price_brl
  );
  if (purchaseError || !purchase) return apiError(purchaseError ?? "Failed to start purchase", 400);

  const origin = request.nextUrl.origin;
  const checkout = await createPaymentCheckoutSession(
    "brl",
    listing.price_brl,
    listing.productName || "Hanna marketplace item",
    { marketplacePurchaseId: purchase.id },
    `${origin}/customer/marketplace?purchase=success`,
    `${origin}/customer/marketplace/${listing.id}?purchase=cancelled`
  );

  if (!checkout.ok) return apiError(checkout.error ?? "Checkout session creation failed", 500);
  return apiSuccess({ checkoutUrl: checkout.checkoutUrl, mocked: checkout.mocked });
}
