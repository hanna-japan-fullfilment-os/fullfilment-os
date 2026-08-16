import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { startPurchaseCheckout } from "@/lib/services/store-visit-concierge";

/** POST /api/v1/store-visits/:id/purchase-checkout — Auth: Bearer <token>. Starts real Stripe checkout for the final amount. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { data: req } = await authResult.auth.supabase.from("store_visit_requests").select("*").eq("id", id).single();
  if (!req) return apiError("Request not found", 404);

  const origin = request.nextUrl.origin;
  const checkout = await startPurchaseCheckout(authResult.auth.supabase, req, origin);
  if (checkout.error) return apiError(checkout.error, 400);
  return apiSuccess({ checkoutUrl: checkout.checkoutUrl, mocked: checkout.mocked });
}
