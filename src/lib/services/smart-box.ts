import type { SupabaseClient } from "@supabase/supabase-js";
import type { Package, Product, ShippingPriorityPreference } from "@/lib/types";
import { getConsolidationRecommendations, type ConsolidationRecommendations } from "./smart-consolidation";
import { checkProductRestrictions, type RestrictionCheckResult, type ProductHazardFlags } from "./product-restrictions";

export interface SmartBoxPlan {
  packageCount: number;
  recommendations: ConsolidationRecommendations;
  restrictions: RestrictionCheckResult | null;
  recommendedScenarioLabel: "CHEAPEST" | "SAFEST" | "FASTEST" | null;
  customerPreference: ShippingPriorityPreference;
  error: string | null;
}

/**
 * Section 10's "Hanna Smart Box" — the source document's own framing:
 * "what is the best way to send everything currently in my
 * warehouse?" Deliberately built as a composition of engines already
 * built and live-tested this session, not a fourth parallel one — the
 * source document itself argues this combination is what makes the
 * feature hard for competitors to copy, and duplicating logic here
 * would undercut that argument rather than support it.
 *
 * Reuses: getConsolidationRecommendations (Module 22) for the
 * cheapest/safest/fastest pricing math and packaging advice,
 * checkProductRestrictions (Module 27) for hazard/prohibited-item
 * screening across the WHOLE set before the customer commits to
 * anything, and the customer's stored shipping-priority preference
 * (Module 30) to highlight one scenario as the default recommendation
 * rather than presenting three options with no guidance.
 *
 * The one genuinely new thing this function does is auto-select every
 * STORED package — no manual selection step, which is the actual
 * "everything currently in my warehouse" framing the source document
 * asks for, distinct from Module 22's Smart Consolidation (which
 * requires the customer to pick which packages to consider).
 */
export async function getSmartBoxPlan(supabase: SupabaseClient, customerId: string): Promise<SmartBoxPlan> {
  const emptyResult: SmartBoxPlan = {
    packageCount: 0,
    recommendations: { scenarios: [], separateShippingEstimateJpy: null, bestSavingsJpy: null, delayAdvisory: null, error: null },
    restrictions: null,
    recommendedScenarioLabel: null,
    customerPreference: "CHEAPEST",
    error: null,
  };

  const { data: profile } = await supabase
    .from("profiles")
    .select("preferred_shipping_priority, country")
    .eq("id", customerId)
    .single();

  const preference = (profile?.preferred_shipping_priority as ShippingPriorityPreference) ?? "CHEAPEST";

  const { data: packages } = await supabase
    .from("packages")
    .select("*, products(*)")
    .eq("customer_id", customerId)
    .eq("status", "STORED")
    .returns<(Package & { products: Product | null })[]>();

  if (!packages || packages.length === 0) {
    return { ...emptyResult, customerPreference: preference, error: "No STORED packages to consolidate yet" };
  }

  const packageIds = packages.map((p) => p.id);
  const recommendations = await getConsolidationRecommendations(supabase, customerId, packageIds);

  if (!profile?.country) {
    return {
      packageCount: packages.length,
      recommendations,
      restrictions: null,
      recommendedScenarioLabel: null,
      customerPreference: preference,
      error: "Add a destination country to your profile to see the full plan",
    };
  }

  // Aggregate hazard flags across every package's linked product — a
  // single combined restrictions check for the whole warehouse, not
  // one per package, since the question is "can this ENTIRE shipment
  // go out," not a per-item breakdown Module 27's own UI already
  // covers at quotation time. Every flag Module 27 recognizes is
  // considered here; only ones actually present get set to true.
  const aggregatedHazards: ProductHazardFlags = {};
  for (const pkg of packages) {
    const product = pkg.products;
    if (!product) continue;
    if (product.fragile) aggregatedHazards.fragile = true;
    if (product.contains_battery) aggregatedHazards.containsBattery = true;
    if (product.is_food) aggregatedHazards.isFood = true;
    if (product.is_cosmetic) aggregatedHazards.isCosmetic = true;
    if (product.is_liquid) aggregatedHazards.isLiquid = true;
    if (product.is_aerosol) aggregatedHazards.isAerosol = true;
    if (product.is_alcohol) aggregatedHazards.isAlcohol = true;
    if (product.is_perfume) aggregatedHazards.isPerfume = true;
    if (product.is_plant_product) aggregatedHazards.isPlantProduct = true;
    if (product.is_animal_product) aggregatedHazards.isAnimalProduct = true;
    if (product.contains_magnet) aggregatedHazards.containsMagnet = true;
    if (product.is_dangerous_goods) aggregatedHazards.isDangerousGoods = true;
    if (product.is_medication) aggregatedHazards.isMedication = true;
    if (product.is_supplement) aggregatedHazards.isSupplement = true;
    if (product.is_flammable) aggregatedHazards.isFlammable = true;
    if (product.requires_special_documentation) aggregatedHazards.requiresSpecialDocumentation = true;
  }

  const restrictions = await checkProductRestrictions(supabase, {
    hazards: aggregatedHazards,
    destinationCountry: profile.country,
    weightG: packages.reduce((sum, p) => sum + (p.weight_g ?? p.products?.weight_g ?? 0), 0),
  });

  const recommendedScenarioLabel = recommendations.scenarios.some((s) => s.label === preference)
    ? preference
    : (recommendations.scenarios[0]?.label ?? null);

  return {
    packageCount: packages.length,
    recommendations,
    restrictions,
    recommendedScenarioLabel,
    customerPreference: preference,
    error: null,
  };
}
