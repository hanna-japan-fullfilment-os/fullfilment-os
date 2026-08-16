import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getPriceIntelligence } from "@/lib/services/price-intelligence";

/**
 * POST /api/v1/price-intelligence/check
 * Auth: Bearer <token>
 * Body: { productId?, productName, currentPriceJpy, destinationCountry, destinationState? }
 *
 * Module 35 — Section 16. Composes real accumulated price history
 * with Module 23's landed-cost calculator. Brazil reference price is
 * staff-entered — absent, not estimated, until someone has actually
 * researched one.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.productName || !body.currentPriceJpy || !body.destinationCountry) {
    return apiError("productName, currentPriceJpy, and destinationCountry are required", 400, "invalid_request");
  }

  const result = await getPriceIntelligence(authResult.auth.supabase, {
    productId: body.productId,
    productName: body.productName,
    currentPriceJpy: body.currentPriceJpy,
    destinationCountry: body.destinationCountry,
    destinationState: body.destinationState,
  });

  return apiSuccess(result);
}
