import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { payForShipment } from "@/lib/services/shipments";

/**
 * POST /api/v1/shipments/:id/pay
 * Auth: Bearer <token>
 * Body (optional): { successUrl, cancelUrl }
 *
 * Real payment integration now (Module 19, Stripe) — but the response
 * shape reflects a real security property, not just a mock: this does
 * NOT return "paid: true". It returns a `checkoutUrl` your client must
 * redirect the customer to. The shipment is only actually marked PAID
 * once Stripe's webhook confirms the charge server-side — a 200 from
 * this endpoint proves a checkout session was created, not that
 * payment happened. Poll GET /api/v1/shipments or /api/v1/me after the
 * customer returns from checkout to see the real status.
 *
 * successUrl/cancelUrl default to this app's own web pages if omitted
 * — a mobile app or partner integration should pass its own
 * deep-link/redirect URLs instead.
 *
 * Without STRIPE_SECRET_KEY configured, this still simulates a
 * successful payment (mocked: true, checkoutUrl: null, already paid by
 * the time this returns) — see src/lib/payments.ts.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const origin = request.headers.get("origin") ?? new URL(request.url).origin;
  const successUrl = body.successUrl ?? `${origin}/customer/shipments?payment=success`;
  const cancelUrl = body.cancelUrl ?? `${origin}/customer/shipments?payment=cancelled`;

  const result = await payForShipment(authResult.auth.supabase, id, successUrl, cancelUrl);

  if (result.error) return apiError(result.error, 400);
  return apiSuccess({ mocked: result.mocked, checkoutUrl: result.checkoutUrl });
}
