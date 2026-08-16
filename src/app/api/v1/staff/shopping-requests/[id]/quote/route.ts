import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { createQuotation } from "@/lib/services/personal-shopping";

/**
 * POST /api/v1/staff/shopping-requests/:id/quote
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: {
 *   productPriceJpy, domesticShippingJpy, serviceFeeJpy,
 *   estimatedIntlShippingJpy, estimatedImportTaxBrl, exchangeRateUsed,
 *   estimatedTotalBrl, expectedPurchaseDate?, expectedDeliveryDate?
 * }
 *
 * REQUESTED -> QUOTED. Can be called again to re-quote (still QUOTED
 * status is allowed) — each call creates a new quotation row, so a
 * customer's decision history isn't overwritten if the price changes.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const required = ["productPriceJpy", "exchangeRateUsed", "estimatedTotalBrl"];
  const missing = required.filter((key) => body[key] === undefined);
  if (missing.length > 0) {
    return apiError(`Missing required fields: ${missing.join(", ")}`, 400, "invalid_request");
  }

  const { data, error } = await createQuotation(authResult.auth.supabase, id, {
    productPriceJpy: body.productPriceJpy,
    domesticShippingJpy: body.domesticShippingJpy ?? 0,
    serviceFeeJpy: body.serviceFeeJpy ?? 0,
    estimatedIntlShippingJpy: body.estimatedIntlShippingJpy ?? 0,
    estimatedImportTaxBrl: body.estimatedImportTaxBrl ?? 0,
    exchangeRateUsed: body.exchangeRateUsed,
    estimatedTotalBrl: body.estimatedTotalBrl,
    expectedPurchaseDate: body.expectedPurchaseDate,
    expectedDeliveryDate: body.expectedDeliveryDate,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ quotationId: data }, 201);
}
