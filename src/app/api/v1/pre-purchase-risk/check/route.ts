import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getPrePurchaseRiskReport } from "@/lib/services/pre-purchase-risk";

/**
 * POST /api/v1/pre-purchase-risk/check
 * Auth: Bearer <token>
 * Body: {
 *   hazards: {...same shape as /product-restrictions/check, plus
 *             isTemperatureSensitive?, isPerishable?, isHighCounterfeitRiskCategory?},
 *   destinationCountry, description?, merchant?,
 *   weightG?, lengthCm?, widthCm?, heightCm?,
 *   sellerRiskAssessmentId?, noTrackingInJapan?, longDomesticDeliveryExpected?
 * }
 *
 * Module 33 — Section 14. Composes Module 25 (seller risk) and Module
 * 27 (product restrictions) into one combined "Hanna Risk Rating" and
 * narrative — see src/lib/services/pre-purchase-risk.ts for why this
 * is synthesis, not a third parallel detection system.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.hazards || !body.destinationCountry) {
    return apiError("hazards and destinationCountry are required", 400, "invalid_request");
  }

  const report = await getPrePurchaseRiskReport(authResult.auth.supabase, {
    hazards: body.hazards,
    destinationCountry: body.destinationCountry,
    description: body.description,
    merchant: body.merchant,
    weightG: body.weightG,
    lengthCm: body.lengthCm,
    widthCm: body.widthCm,
    heightCm: body.heightCm,
    sellerRiskAssessmentId: body.sellerRiskAssessmentId,
    noTrackingInJapan: body.noTrackingInJapan,
    longDomesticDeliveryExpected: body.longDomesticDeliveryExpected,
  });

  return apiSuccess(report);
}
