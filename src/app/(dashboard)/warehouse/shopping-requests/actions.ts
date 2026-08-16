"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import * as shoppingService from "@/lib/services/personal-shopping";
import { calculateLandedCost, type LandedCostBreakdown } from "@/lib/services/landed-cost";
import { getPrePurchaseRiskReport, type PrePurchaseRiskReport, type PrePurchaseRiskHazards } from "@/lib/services/pre-purchase-risk";

export type { CreateQuotationInput } from "@/lib/services/personal-shopping";

/**
 * Module 23: lets staff auto-fill a quotation's exchange rate and
 * estimated import tax instead of guessing by hand, reusing the exact
 * same calculator the customer-facing tool at /customer/cost-calculator
 * uses — one implementation, whether staff or a customer is asking.
 * Still just a suggestion: the fields on the actual quotation form
 * remain editable, since staff may know something the calculator
 * doesn't (a customs broker's actual quote, a specific product
 * category's real rate, etc.).
 */
export async function estimateLandedCostForQuote(
  requestId: string,
  input: { productPriceJpy: number; domesticShippingJpy: number; serviceFeeJpy: number; estimatedIntlShippingJpy: number }
): Promise<{ breakdown: LandedCostBreakdown | null; error: string | null }> {
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("personal_shopping_requests")
    .select("customer_id, profiles(country)")
    .eq("id", requestId)
    .single();

  const country = (request?.profiles as unknown as { country: string | null } | null)?.country;
  if (!country) {
    return { breakdown: null, error: "This customer has no destination country on file yet" };
  }

  const result = await calculateLandedCost(supabase, {
    productPriceJpy: input.productPriceJpy,
    domesticShippingJpy: input.domesticShippingJpy,
    serviceFeeJpy: input.serviceFeeJpy,
    estimatedIntlShippingJpy: input.estimatedIntlShippingJpy,
    destinationCountry: country,
  });

  return result;
}

/**
 * Module 27 — Section 7's "before the customer pays" restriction
 * check, run from the same staff quotation screen where pricing is
 * decided. Purely advisory here — doesn't block sending a quotation,
 * same posture as the auto-calculate button above it.
 */
/**
 * Module 33 — Section 14's "before the customer pays" composite risk
 * report. Supersedes the Module 27-only restriction check that was
 * here before — PrePurchaseRiskReport.restrictionCheck IS the same
 * RestrictionCheckResult, just with seller risk (Module 25) and
 * shipping-risk heuristics layered on top, so nothing is lost by the
 * swap.
 */
export async function checkPrePurchaseRisk(
  requestId: string,
  hazards: PrePurchaseRiskHazards,
  sellerRiskAssessmentId: string | undefined,
  productMeta: {
    description?: string;
    merchant?: string;
    weightG?: number;
    lengthCm?: number;
    widthCm?: number;
    heightCm?: number;
    noTrackingInJapan?: boolean;
    longDomesticDeliveryExpected?: boolean;
  }
): Promise<{ result: PrePurchaseRiskReport | null; error: string | null }> {
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("personal_shopping_requests")
    .select("profiles(country)")
    .eq("id", requestId)
    .single();

  const country = (request?.profiles as unknown as { country: string | null } | null)?.country;
  if (!country) {
    return { result: null, error: "This customer has no destination country on file yet" };
  }

  const result = await getPrePurchaseRiskReport(supabase, {
    hazards,
    destinationCountry: country,
    sellerRiskAssessmentId,
    ...productMeta,
  });

  return { result, error: null };
}

export async function createQuotation(requestId: string, input: shoppingService.CreateQuotationInput) {
  const supabase = await createClient();
  const result = await shoppingService.createQuotation(supabase, requestId, input);
  if (!result.error) {
    revalidatePath("/warehouse/shopping-requests");
    revalidatePath(`/warehouse/shopping-requests/${requestId}`);
  }
  return result;
}

export async function markRequestPurchasing(requestId: string) {
  const supabase = await createClient();
  const result = await shoppingService.markRequestPurchasing(supabase, requestId);
  if (!result.error) {
    revalidatePath("/warehouse/shopping-requests");
    revalidatePath(`/warehouse/shopping-requests/${requestId}`);
  }
  return result;
}

export async function markRequestPurchased(
  requestId: string,
  trackingNumber: string,
  merchant: string,
  declaredValueJpy: number
) {
  const supabase = await createClient();
  const result = await shoppingService.markRequestPurchased(
    supabase,
    requestId,
    trackingNumber,
    merchant,
    declaredValueJpy
  );
  if (!result.error) {
    revalidatePath("/warehouse/shopping-requests");
    revalidatePath(`/warehouse/shopping-requests/${requestId}`);
    revalidatePath("/warehouse/inventory");
  }
  return result;
}
