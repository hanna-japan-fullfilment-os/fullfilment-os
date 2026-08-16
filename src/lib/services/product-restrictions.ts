import type { SupabaseClient } from "@supabase/supabase-js";
import type { Box, ShippingCarrier } from "@/lib/types";
import { fitBoxForPackages } from "./packing";

export interface ProductHazardFlags {
  fragile?: boolean;
  containsBattery?: boolean;
  isFood?: boolean;
  isCosmetic?: boolean;
  isLiquid?: boolean;
  isAerosol?: boolean;
  isAlcohol?: boolean;
  isPerfume?: boolean;
  isPlantProduct?: boolean;
  isAnimalProduct?: boolean;
  containsMagnet?: boolean;
  isDangerousGoods?: boolean;
  isMedication?: boolean;
  isSupplement?: boolean;
  isFlammable?: boolean;
  requiresSpecialDocumentation?: boolean;
}

const FLAG_TO_CATEGORIES: Record<keyof ProductHazardFlags, string[]> = {
  fragile: [],
  containsBattery: ["BATTERY"],
  isFood: ["FOOD"],
  isCosmetic: [],
  isLiquid: ["LIQUID"],
  isAerosol: ["AEROSOL"],
  isAlcohol: ["ALCOHOL_COSMETIC"],
  isPerfume: ["PERFUME"],
  isPlantProduct: ["PLANT"],
  isAnimalProduct: ["ANIMAL_PRODUCT"],
  containsMagnet: ["MAGNET"],
  isDangerousGoods: ["DANGEROUS_GOODS"],
  isMedication: ["MEDICATION"],
  isSupplement: ["SUPPLEMENT"],
  isFlammable: ["FLAMMABLE"],
  requiresSpecialDocumentation: [],
};

export interface CarrierCompatibility {
  carrier: ShippingCarrier;
  compatible: boolean;
  restrictions: {
    hazardCategory: string;
    level: string;
    notes: string | null;
    needsVerification: boolean;
    quantityThresholdUnits: number | null;
    packagingRequirements: string | null;
  }[];
}

export interface ProhibitedItemMatch {
  itemPattern: string;
  reason: string;
  sourceDescription: string | null;
  needsVerification: boolean;
}

export interface RestrictionCheckResult {
  flaggedCategories: string[];
  carrierCompatibility: CarrierCompatibility[];
  compatibleCarriers: ShippingCarrier[];
  prohibitedItemMatches: ProhibitedItemMatch[];
  oversized: boolean;
  requiresSpecialDocumentation: boolean;
  alternatives: string[];
  hasAnyBlocker: boolean;
  needsHumanReview: boolean;
  reviewReason: string | null;
}

const ALL_CARRIERS: ShippingCarrier[] = ["JAPAN_POST_EMS", "JAPAN_POST_SURFACE", "DHL", "FEDEX"];

/**
 * Section 7's core feature: before a customer pays, check whether a
 * product is likely to create shipping problems, and show which
 * carriers can still handle it. Composes three things that already
 * exist and were already tested this session, rather than duplicating
 * logic: carrier_restrictions (Module 27, this migration),
 * prohibited_items text matching (Module 12's customs declaration
 * checker, reused here — same rules, now checked BEFORE purchase
 * instead of only at declaration time), and fitBoxForPackages (Module
 * 9/22) for the "oversized" check, since "does this fit in any box we
 * have" is exactly what oversized means operationally.
 *
 * Module 77 — Section 58 added hazardsSource and needsHumanReview.
 * Blocking (hasAnyBlocker) still depends only on restriction_level /
 * a real prohibited_items match — NOT on needs_verification, which in
 * this codebase is a due-diligence freshness marker (checked live:
 * every current PROHIBITED restriction already has
 * needs_verification = true), not a confidence gate on the rule
 * itself. Treating it as one would have silently removed every real
 * safety block currently in effect. The document's actual "uncertain
 * product, needs review" case is about data PROVENANCE — hazards has
 * always been caller-supplied with no way to tell a real catalog
 * match from a customer's guess or simply unknown data — so
 * needsHumanReview is true whenever hazardsSource isn't a confident
 * catalog match, independent of whether anything was actually
 * flagged as restricted.
 */
export async function checkProductRestrictions(
  supabase: SupabaseClient,
  input: {
    hazards: ProductHazardFlags;
    hazardsSource?: "CATALOG_MATCH" | "CUSTOMER_REPORTED" | "UNKNOWN";
    destinationCountry: string;
    description?: string;
    merchant?: string;
    weightG?: number;
    lengthCm?: number;
    widthCm?: number;
    heightCm?: number;
  }
): Promise<RestrictionCheckResult> {
  const flaggedCategories = new Set<string>();
  for (const [flag, active] of Object.entries(input.hazards)) {
    if (active) {
      for (const category of FLAG_TO_CATEGORIES[flag as keyof ProductHazardFlags] ?? []) {
        flaggedCategories.add(category);
      }
    }
  }

  const { data: restrictions } = await supabase
    .from("carrier_restrictions")
    .select("*")
    .eq("active", true)
    .in("hazard_category", Array.from(flaggedCategories).length > 0 ? Array.from(flaggedCategories) : ["__none__"]);

  const carrierCompatibility: CarrierCompatibility[] = ALL_CARRIERS.map((carrier) => {
    const carrierRestrictions = (restrictions ?? [])
      .filter((r) => r.carrier === carrier)
      .map((r) => ({
        hazardCategory: r.hazard_category as string,
        level: r.restriction_level as string,
        notes: r.notes as string | null,
        needsVerification: r.needs_verification as boolean,
        quantityThresholdUnits: r.quantity_threshold_units as number | null,
        packagingRequirements: r.packaging_requirements as string | null,
      }));

    const compatible = !carrierRestrictions.some((r) => r.level === "PROHIBITED");

    return { carrier, compatible, restrictions: carrierRestrictions };
  });

  const compatibleCarriers = carrierCompatibility.filter((c) => c.compatible).map((c) => c.carrier);

  const prohibitedItemMatches: ProhibitedItemMatch[] = [];
  if (input.description || input.merchant) {
    const { data: prohibitedRules } = await supabase
      .from("prohibited_items")
      .select("*")
      .ilike("destination_country", input.destinationCountry);

    const haystack = `${input.description ?? ""} ${input.merchant ?? ""}`.toLowerCase();
    for (const rule of prohibitedRules ?? []) {
      const needle = rule.item_pattern.replace(/%/g, "").toLowerCase().trim();
      if (needle && haystack.includes(needle)) {
        prohibitedItemMatches.push({
          itemPattern: rule.item_pattern,
          reason: rule.reason,
          sourceDescription: rule.source_description,
          needsVerification: rule.needs_verification,
        });
      }
    }
  }

  let oversized = false;
  if (input.weightG || input.lengthCm) {
    const { data: boxes } = await supabase.from("boxes").select("*").eq("active", true).returns<Box[]>();
    const fit = fitBoxForPackages(
      [
        {
          id: "check",
          weight_g: input.weightG ?? null,
          length_cm: input.lengthCm ?? null,
          width_cm: input.widthCm ?? null,
          height_cm: input.heightCm ?? null,
          products: null,
        } as never,
      ],
      boxes ?? []
    );
    oversized = fit.needsManualReview;
  }

  const alternatives: string[] = [];
  if (flaggedCategories.has("BATTERY")) {
    alternatives.push(
      "Ask the seller whether the item can ship without its battery, or check if a battery-free version exists."
    );
  }
  if (flaggedCategories.has("AEROSOL") || flaggedCategories.has("FLAMMABLE")) {
    alternatives.push("Look for a non-aerosol or non-pressurized version of the same product, if one exists.");
  }
  if (flaggedCategories.has("ALCOHOL_COSMETIC") || flaggedCategories.has("PERFUME")) {
    alternatives.push(
      "Alcohol-based cosmetics and perfumes are often restricted to sea/surface shipping only — expect a longer delivery time."
    );
  }
  if (compatibleCarriers.length > 0 && compatibleCarriers.length < ALL_CARRIERS.length) {
    alternatives.push(
      `This item can still ship via: ${compatibleCarriers.map((c) => c.replace(/_/g, " ")).join(", ")}.`
    );
  }
  if (oversized) {
    alternatives.push("This item doesn't fit any standard box — a custom box or freight quote may be needed; ask staff.");
  }

  const hazardsSource = input.hazardsSource ?? "UNKNOWN";
  const needsHumanReview = hazardsSource !== "CATALOG_MATCH";
  const reviewReason = needsHumanReview
    ? hazardsSource === "CUSTOMER_REPORTED"
      ? "Hazard information for this item was self-reported by the customer, not confirmed against a catalog match — recommend a human double-check before shipping."
      : "This item isn't matched to a catalog product, so its restriction status is unknown, not confirmed safe — recommend review before shipping."
    : null;

  return {
    flaggedCategories: Array.from(flaggedCategories),
    carrierCompatibility,
    compatibleCarriers,
    prohibitedItemMatches,
    oversized,
    requiresSpecialDocumentation: Boolean(input.hazards.requiresSpecialDocumentation),
    alternatives,
    hasAnyBlocker: compatibleCarriers.length === 0 || prohibitedItemMatches.length > 0,
    needsHumanReview,
    reviewReason,
  };
}
