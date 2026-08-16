import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { identifyProductFromImage, confidenceLevelToScore } from "@/lib/image-identification";
import { calculateLandedCost } from "@/lib/services/landed-cost";

/**
 * POST /api/v1/image-identification/identify
 * Auth: Bearer <token>
 * Body: { imageBase64: string, imageMediaType: string }
 *
 * Module 47 — Section 28. Persists the result (including the uploaded
 * image, already stored by the caller in Supabase Storage — see the
 * customer Server Action) and enriches with real landed-cost estimates
 * when a JPY price was found among current sellers, reusing Module
 * 23's calculator rather than fabricating a cost.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.imageBase64 || !body.imageMediaType || !body.imageUrl) {
    return apiError("imageBase64, imageMediaType, and imageUrl are required", 400, "invalid_request");
  }

  const result = await identifyProductFromImage(body.imageBase64, body.imageMediaType);

  if (result.error && !result.summary) {
    return apiError(result.error, result.mocked ? 501 : 502);
  }

  let landedCostLow: number | null = null;
  let landedCostHigh: number | null = null;

  const cheapestSellerPriceJpy = result.currentSellers
    .map((s) => s.priceJpy)
    .filter((p): p is number => typeof p === "number" && p > 0)
    .sort((a, b) => a - b)[0];

  if (cheapestSellerPriceJpy) {
    const { data: profile } = await authResult.auth.supabase
      .from("profiles")
      .select("country, state_province")
      .eq("id", authResult.auth.userId)
      .single();

    if (profile?.country) {
      const { breakdown } = await calculateLandedCost(authResult.auth.supabase, {
        productPriceJpy: cheapestSellerPriceJpy,
        destinationCountry: profile.country,
        destinationState: profile.state_province || undefined,
      });
      landedCostLow = breakdown?.totalLowBrl ?? null;
      landedCostHigh = breakdown?.totalHighBrl ?? null;
    }
  }

  const { data, error } = await authResult.auth.supabase
    .from("image_identification_requests")
    .insert({
      customer_id: authResult.auth.userId,
      image_url: body.imageUrl,
      identified_product_name: result.productName,
      identified_brand: result.brand,
      identified_model: result.model,
      identified_size_or_shade: result.sizeOrShade,
      japanese_product_name: result.japaneseProductName,
      similar_products: result.similarProducts,
      current_sellers: result.currentSellers,
      expected_landed_cost_brl_low: landedCostLow,
      expected_landed_cost_brl_high: landedCostHigh,
      confidence_level: result.confidenceLevel,
      needs_human_review: result.needsHumanReview,
    })
    .select("*")
    .single();

  if (error) return apiError(error.message, 400);

  // Section 51's own cited example, verbatim.
  await authResult.auth.supabase.from("recommendation_confidence").insert({
    reference_type: "PRODUCT_IDENTIFICATION",
    reference_id: data.id,
    customer_id: authResult.auth.userId,
    confidence_score: confidenceLevelToScore(result.confidenceLevel),
    evidence_used: result.confidenceNotes,
    missing_information: result.missingInformation,
  });

  return apiSuccess({ ...data, summary: result.summary }, 201);
}
