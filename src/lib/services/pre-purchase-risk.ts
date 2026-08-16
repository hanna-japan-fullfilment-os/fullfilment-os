import type { SupabaseClient } from "@supabase/supabase-js";
import { checkProductRestrictions, type ProductHazardFlags, type RestrictionCheckResult } from "./product-restrictions";
import { getSellerAssessment, type SellerRiskAssessment } from "./seller-risk";

export interface PrePurchaseRiskHazards extends ProductHazardFlags {
  isTemperatureSensitive?: boolean;
  isPerishable?: boolean;
  isHighCounterfeitRiskCategory?: boolean;
}

export interface PrePurchaseRiskInput {
  hazards: PrePurchaseRiskHazards;
  destinationCountry: string;
  description?: string;
  merchant?: string;
  weightG?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  sellerRiskAssessmentId?: string;
  noTrackingInJapan?: boolean;
  longDomesticDeliveryExpected?: boolean;
}

export type RiskRating = "LOW" | "MEDIUM" | "HIGH";

export interface PrePurchaseRiskReport {
  overallRating: RiskRating;
  summary: string;
  productRiskFlags: string[];
  sellerRisk: SellerRiskAssessment | null;
  shippingRiskFlags: string[];
  restrictionCheck: RestrictionCheckResult;
}

/**
 * Section 14's pre-purchase risk report — deliberately a composition
 * of Module 25 (seller risk) and Module 27 (product restrictions),
 * not a third parallel system. The source document's own example
 * narrative — "The seller is well rated, but the listing does not
 * confirm whether the product powers on. A pre-shipment inspection is
 * recommended." — is the exact phrasing pattern Module 25 already
 * uses for seller-risk display, which is why this function's job is
 * synthesis (pull both existing assessments, add the few genuinely new
 * shipping-risk heuristics, and produce ONE combined rating and
 * narrative) rather than re-implementing risk detection from scratch.
 *
 * The seasonal-delay flag is an illustrative heuristic (peak
 * Nov 15–Jan 15 shipping season), not a real carrier capacity feed —
 * this build has no more access to actual carrier seasonal-delay data
 * than it does to real-time restricted-goods policy (Module 27) or
 * current Brazilian tax law (Module 23). Stated plainly rather than
 * presented as more precise than it is.
 */
export async function getPrePurchaseRiskReport(
  supabase: SupabaseClient,
  input: PrePurchaseRiskInput
): Promise<PrePurchaseRiskReport> {
  const restrictionCheck = await checkProductRestrictions(supabase, {
    hazards: input.hazards,
    destinationCountry: input.destinationCountry,
    description: input.description,
    merchant: input.merchant,
    weightG: input.weightG,
    lengthCm: input.lengthCm,
    widthCm: input.widthCm,
    heightCm: input.heightCm,
  });

  const sellerRisk = input.sellerRiskAssessmentId
    ? await getSellerAssessment(supabase, input.sellerRiskAssessmentId)
    : null;

  const productRiskFlags: string[] = [];
  if (input.hazards.fragile) productRiskFlags.push("Fragile");
  if (input.hazards.isTemperatureSensitive) productRiskFlags.push("Temperature-sensitive");
  if (input.hazards.isPerishable) productRiskFlags.push("Expiring soon");
  if (restrictionCheck.oversized) productRiskFlags.push("Oversized");
  if (input.hazards.isLiquid) productRiskFlags.push("Contains liquid");
  if (input.hazards.isAlcohol) productRiskFlags.push("Contains alcohol");
  if (input.hazards.containsBattery) productRiskFlags.push("Contains battery");
  if (restrictionCheck.prohibitedItemMatches.length > 0) productRiskFlags.push("Possible prohibited ingredient");
  if (input.hazards.isHighCounterfeitRiskCategory) productRiskFlags.push("High counterfeit-risk category");

  const shippingRiskFlags: string[] = [];
  if (input.noTrackingInJapan) shippingRiskFlags.push("No tracking within Japan");
  if (input.longDomesticDeliveryExpected) shippingRiskFlags.push("Long domestic delivery time expected");
  if (restrictionCheck.compatibleCarriers.length < 2) shippingRiskFlags.push("Limited carrier options for this item");
  if (restrictionCheck.oversized) shippingRiskFlags.push("High volumetric weight");

  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const seasonalDelayRisk = (month === 11 && day >= 15) || month === 12 || (month === 1 && day <= 15);
  if (seasonalDelayRisk) shippingRiskFlags.push("Seasonal delay possibility (peak shipping season)");

  // Simple point-based scoring, not a black box: each real signal adds
  // one point, thresholds map to the three ratings the source document
  // asks for.
  let points = productRiskFlags.length + shippingRiskFlags.length;
  if (restrictionCheck.hasAnyBlocker) points += 3;
  if (sellerRisk?.hanna_recommendation === "HIGH") points += 3;
  else if (sellerRisk?.hanna_recommendation === "MEDIUM") points += 1;

  const overallRating: RiskRating = points >= 4 ? "HIGH" : points >= 1 ? "MEDIUM" : "LOW";

  const narrativeParts: string[] = [];
  if (sellerRisk) {
    narrativeParts.push(
      sellerRisk.hanna_recommendation === "LOW"
        ? "The seller is well rated."
        : sellerRisk.hanna_recommendation === "MEDIUM"
          ? "The seller has some mixed signals worth a second look."
          : "The seller carries meaningful risk signals."
    );
  }
  if (productRiskFlags.length > 0) {
    narrativeParts.push(`This item is flagged for: ${productRiskFlags.join(", ").toLowerCase()}.`);
  }
  if (restrictionCheck.hasAnyBlocker) {
    narrativeParts.push("At least one carrier or customs concern needs resolving before this can ship as-is.");
  }
  if (shippingRiskFlags.length > 0) {
    narrativeParts.push(`Shipping notes: ${shippingRiskFlags.join(", ").toLowerCase()}.`);
  }
  if (narrativeParts.length === 0) {
    narrativeParts.push("No specific risk signals were found for this item.");
  }
  if (overallRating !== "LOW") {
    narrativeParts.push("A pre-shipment inspection is recommended before this ships internationally.");
  }

  const summary = `Hanna Risk Rating: ${overallRating.charAt(0) + overallRating.slice(1).toLowerCase()}. ${narrativeParts.join(" ")}`;

  return { overallRating, summary, productRiskFlags, sellerRisk, shippingRiskFlags, restrictionCheck };
}
