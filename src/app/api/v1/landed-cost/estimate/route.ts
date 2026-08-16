import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { calculateLandedCost } from "@/lib/services/landed-cost";

/**
 * POST /api/v1/landed-cost/estimate
 * Auth: Bearer <token>
 * Body: {
 *   productPriceJpy, domesticShippingJpy?, serviceFeeJpy?, insuranceJpy?,
 *   estimatedIntlShippingJpy?, intlShippingIsConfirmed?,
 *   destinationCountry, destinationState?, weightG?
 * }
 *
 * Module 23 — Section 3's Brazil landed-cost calculator. Doesn't
 * require an existing shopping request or job — usable as a standalone
 * "what would this roughly cost" tool before a customer commits to
 * anything. Returns a low/high range, not a point estimate, and always
 * names the rule version used (see landed_cost_rules —
 * needs_verification on the current seed row means it's a placeholder,
 * not confirmed current Brazilian tax law).
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.productPriceJpy || !body.destinationCountry) {
    return apiError("productPriceJpy and destinationCountry are required", 400, "invalid_request");
  }

  const result = await calculateLandedCost(authResult.auth.supabase, {
    productPriceJpy: body.productPriceJpy,
    domesticShippingJpy: body.domesticShippingJpy,
    serviceFeeJpy: body.serviceFeeJpy,
    insuranceJpy: body.insuranceJpy,
    estimatedIntlShippingJpy: body.estimatedIntlShippingJpy,
    intlShippingIsConfirmed: body.intlShippingIsConfirmed,
    destinationCountry: body.destinationCountry,
    destinationState: body.destinationState,
    weightG: body.weightG,
  });

  if (result.error) return apiError(result.error, 400);
  return apiSuccess(result.breakdown);
}
