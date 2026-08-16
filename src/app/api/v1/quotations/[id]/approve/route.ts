import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { approveQuotation } from "@/lib/services/personal-shopping";

/**
 * POST /api/v1/quotations/:id/approve
 * Auth: Bearer <token>
 * Body (optional): { successUrl, cancelUrl }
 *
 * Same security property as POST /api/v1/shipments/:id/pay: this does
 * NOT return "approved: true". It returns a checkoutUrl your client
 * must redirect the customer to — the quotation is only actually
 * approved once Stripe's webhook confirms the charge. Charged in BRL,
 * not JPY.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const origin = request.headers.get("origin") ?? new URL(request.url).origin;
  const successUrl = body.successUrl ?? `${origin}/customer/shopping-requests?payment=success`;
  const cancelUrl = body.cancelUrl ?? `${origin}/customer/shopping-requests?payment=cancelled`;

  const result = await approveQuotation(authResult.auth.supabase, id, successUrl, cancelUrl);

  if (result.error) return apiError(result.error, 400);
  return apiSuccess({ mocked: result.mocked, checkoutUrl: result.checkoutUrl });
}
