"use server";

import { createClient } from "@/lib/supabase/server";
import { identifyProductFromImage, confidenceLevelToScore, type IdentificationResult } from "@/lib/image-identification";
import { calculateLandedCost } from "@/lib/services/landed-cost";
import { createShoppingRequest } from "@/lib/services/personal-shopping";

export async function identifyImageAction(
  formData: FormData
): Promise<{
  error: string | null;
  result: (IdentificationResult & { id?: string; landedCostBrlLow: number | null; landedCostBrlHigh: number | null }) | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", result: null };

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { error: "No image provided", result: null };
  }

  const arrayBuffer = await file.arrayBuffer();
  const imageBase64 = Buffer.from(arrayBuffer).toString("base64");
  const imageMediaType = file.type || "image/jpeg";

  const extension = file.name.split(".").pop() ?? "jpg";
  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("identification-images")
    .upload(path, file, { contentType: imageMediaType });

  if (uploadError) {
    return { error: uploadError.message, result: null };
  }

  const { data: publicUrlData } = supabase.storage.from("identification-images").getPublicUrl(path);

  const result = await identifyProductFromImage(imageBase64, imageMediaType);

  if (result.error && !result.summary) {
    return { error: result.error, result: null };
  }

  let landedCostLow: number | null = null;
  let landedCostHigh: number | null = null;

  const cheapestSellerPriceJpy = result.currentSellers
    .map((s) => s.priceJpy)
    .filter((p): p is number => typeof p === "number" && p > 0)
    .sort((a, b) => a - b)[0];

  if (cheapestSellerPriceJpy) {
    const { data: profile } = await supabase.from("profiles").select("country, state_province").eq("id", user.id).single();
    if (profile?.country) {
      const { breakdown } = await calculateLandedCost(supabase, {
        productPriceJpy: cheapestSellerPriceJpy,
        destinationCountry: profile.country,
        destinationState: profile.state_province || undefined,
      });
      landedCostLow = breakdown?.totalLowBrl ?? null;
      landedCostHigh = breakdown?.totalHighBrl ?? null;
    }
  }

  const { data: savedRow, error: saveError } = await supabase
    .from("image_identification_requests")
    .insert({
      customer_id: user.id,
      image_url: publicUrlData.publicUrl,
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
    .select("id")
    .single();

  if (saveError) {
    return { error: saveError.message, result: null };
  }

  // Section 51's own cited example, verbatim: "Product identification
  // confidence: 94%. Matched from packaging, barcode and brand
  // catalog. Shade number is not visible and requires customer
  // confirmation." confidence_score is honestly mapped from the
  // model's own HIGH/MEDIUM/LOW self-assessment, not a fabricated
  // precise percentage — see confidenceLevelToScore.
  await supabase.from("recommendation_confidence").insert({
    reference_type: "PRODUCT_IDENTIFICATION",
    reference_id: savedRow.id,
    customer_id: user.id,
    confidence_score: confidenceLevelToScore(result.confidenceLevel),
    evidence_used: result.confidenceNotes,
    missing_information: result.missingInformation,
  });

  return { error: null, result: { ...result, id: savedRow.id, landedCostBrlLow: landedCostLow, landedCostBrlHigh: landedCostHigh } };
}

/**
 * Same composability pattern as the concierge and listing analyzer —
 * an identification result becomes a real shopping request through
 * Module 21's existing service, not a parallel implementation.
 */
export async function createRequestFromIdentification(
  productName: string,
  japaneseProductName: string | null
): Promise<{ error: string | null; requestId: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in", requestId: null };

  const description = japaneseProductName ? `${productName} (${japaneseProductName})` : productName;
  const result = await createShoppingRequest(supabase, user.id, { description });

  return { error: result.error, requestId: result.data?.id ?? null };
}
