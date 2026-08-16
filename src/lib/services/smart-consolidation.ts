import type { SupabaseClient } from "@supabase/supabase-js";
import type { Box, Package, Product, ShippingCarrier, ShippingRate } from "@/lib/types";
import { fitBoxForPackages, type BoxSuggestion } from "./packing";

type PackageWithProduct = Package & { products: Product | null };

export interface PackagingRecommendation {
  reason: string;
}

export interface ConsolidationScenario {
  label: "CHEAPEST" | "SAFEST" | "FASTEST";
  carrier: ShippingCarrier;
  serviceLevel: string;
  estimatedPriceJpy: number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  boxGroups: { boxId: string; boxName: string; packageIds: string[] }[];
  packagingRecommendations: PackagingRecommendation[];
  insuranceRecommendedJpy: number | null;
  signatureRecommended: boolean;
  needsManualReview: boolean;
}

export interface ConsolidationRecommendations {
  scenarios: ConsolidationScenario[];
  separateShippingEstimateJpy: number | null;
  bestSavingsJpy: number | null;
  delayAdvisory: string | null;
  error: string | null;
}

function computeBillableWeight(fit: BoxSuggestion, box: Box): number {
  const dimensionalG = Math.round(((box.length_cm * box.width_cm * box.height_cm) / 5000) * 1000);
  return Math.max(fit.totalWeightG, dimensionalG);
}

function serviceLevelFor(carrier: ShippingCarrier): string {
  switch (carrier) {
    case "JAPAN_POST_EMS":
      return "EMS";
    case "JAPAN_POST_SURFACE":
      return "Surface";
    default:
      return "Standard";
  }
}

async function ratesAtWeight(
  supabase: SupabaseClient,
  country: string,
  billableWeightG: number,
  excludeCarriers: ShippingCarrier[] = []
): Promise<ShippingRate[]> {
  let query = supabase
    .from("shipping_rates")
    .select("*")
    .ilike("destination_country", country)
    .lte("weight_min_g", billableWeightG)
    .gte("weight_max_g", billableWeightG);

  if (excludeCarriers.length > 0) {
    query = query.not("carrier", "in", `(${excludeCarriers.join(",")})`);
  }

  const { data } = await query.returns<ShippingRate[]>();
  return data ?? [];
}

async function cheapestRateFor(
  supabase: SupabaseClient,
  country: string,
  fit: BoxSuggestion,
  overrideBillableG?: number,
  excludeCarriers: ShippingCarrier[] = []
): Promise<{ rate: ShippingRate } | null> {
  const billableWeightG = overrideBillableG ?? (fit.box ? computeBillableWeight(fit, fit.box) : fit.totalWeightG);
  const rates = await ratesAtWeight(supabase, country, billableWeightG, excludeCarriers);
  if (rates.length === 0) return null;
  const cheapest = rates.slice().sort((a, b) => a.price_jpy - b.price_jpy)[0];
  return { rate: cheapest };
}

async function fastestRateFor(
  supabase: SupabaseClient,
  country: string,
  fit: BoxSuggestion
): Promise<{ rate: ShippingRate } | null> {
  const billableWeightG = fit.box ? computeBillableWeight(fit, fit.box) : fit.totalWeightG;
  const rates = await ratesAtWeight(supabase, country, billableWeightG);
  if (rates.length === 0) return null;
  const fastest = rates.slice().sort((a, b) => a.estimated_days_min - b.estimated_days_min)[0];
  return { rate: fastest };
}

/**
 * Section 2's core ask: given a candidate set of STORED packages
 * (before the customer commits to creating a consolidation job),
 * compute three scenarios — cheapest, safest, fastest — each with a
 * real estimated price/timeline and concrete packaging advice, plus a
 * comparison against shipping everything separately so the customer
 * sees the actual number consolidation saves them, not just a
 * "consolidation completed" message.
 *
 * Reuses fitBoxForPackages (Module 9/22) for box selection and the
 * same billable-weight formula as create_shipment_draft (Module 19/20)
 * for pricing — this is advisory, shown before any commitment, so it
 * deliberately does NOT create a job or lock in a price the way
 * checkout does. The real price is always whatever
 * create_shipment_draft computes at actual shipment creation time.
 */
export async function getConsolidationRecommendations(
  supabase: SupabaseClient,
  customerId: string,
  packageIds: string[]
): Promise<ConsolidationRecommendations> {
  const emptyResult: ConsolidationRecommendations = {
    scenarios: [],
    separateShippingEstimateJpy: null,
    bestSavingsJpy: null,
    delayAdvisory: null,
    error: null,
  };

  if (packageIds.length === 0) {
    return { ...emptyResult, error: "Select at least one package" };
  }

  const [{ data: packages }, { data: boxes }, { data: profile }, { count: otherExpectedCount }] = await Promise.all([
    supabase
      .from("packages")
      .select("*, products(*)")
      .in("id", packageIds)
      .eq("customer_id", customerId)
      .returns<PackageWithProduct[]>(),
    supabase.from("boxes").select("*").eq("active", true).returns<Box[]>(),
    supabase.from("profiles").select("country").eq("id", customerId).single(),
    supabase
      .from("packages")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", customerId)
      .eq("status", "EXPECTED"),
  ]);

  if (!packages || packages.length === 0) {
    return { ...emptyResult, error: "No matching STORED packages found" };
  }
  if (!profile?.country) {
    return { ...emptyResult, error: "Add a destination country to your profile first" };
  }

  const country = profile.country;
  const boxList = boxes ?? [];

  // --- Baseline: what would it cost to ship each package alone? ---
  let separateShippingEstimateJpy = 0;
  let separateEstimateHasGap = false;

  for (const pkg of packages) {
    const fit = fitBoxForPackages([pkg], boxList);
    if (!fit.box) {
      separateEstimateHasGap = true;
      continue;
    }
    const billableWeightG = computeBillableWeight(fit, fit.box);
    const rates = await ratesAtWeight(supabase, country, billableWeightG);
    if (rates.length > 0) {
      separateShippingEstimateJpy += rates.slice().sort((a, b) => a.price_jpy - b.price_jpy)[0].price_jpy;
    } else {
      separateEstimateHasGap = true;
    }
  }

  // --- Consolidated fit: everything in one group (used by CHEAPEST/FASTEST) ---
  const consolidatedFit = fitBoxForPackages(packages, boxList);

  // --- Hazard/fragility analysis, drives SAFEST's packaging advice and box split ---
  const fragileOrHazardPackages = packages.filter((p) => {
    const product = p.products;
    return (
      product?.fragile ||
      product?.is_liquid ||
      product?.is_aerosol ||
      product?.is_alcohol ||
      product?.contains_battery ||
      product?.is_dangerous_goods
    );
  });
  const safePackages = packages.filter((p) => !fragileOrHazardPackages.includes(p));

  const packagingRecommendations: PackagingRecommendation[] = [];
  const unmatchedCount = packages.filter((p) => !p.products).length;
  if (unmatchedCount > 0) {
    packagingRecommendations.push({
      reason: `${unmatchedCount} package(s) aren't matched to a catalog product — staff should assess packaging needs manually.`,
    });
  }
  if (packages.some((p) => p.products?.fragile)) {
    packagingRecommendations.push({ reason: "Add bubble wrap and reinforced corners for fragile items." });
  }
  if (packages.some((p) => p.products?.is_liquid || p.products?.is_aerosol || p.products?.is_alcohol)) {
    packagingRecommendations.push({
      reason: "Add a waterproof liner and keep liquids/aerosols separate from electronics.",
    });
  }
  if (packages.some((p) => p.products?.contains_battery)) {
    packagingRecommendations.push({ reason: "Keep battery-containing items separate per carrier rules." });
  }
  if (fragileOrHazardPackages.length > 0 && safePackages.length > 0) {
    packagingRecommendations.push({
      reason: `Split into two boxes: ${fragileOrHazardPackages.length} fragile/sensitive item(s) separate from ${safePackages.length} other item(s).`,
    });
  }

  const scenarios: ConsolidationScenario[] = [];

  // --- CHEAPEST ---
  const cheapestRate = await cheapestRateFor(supabase, country, consolidatedFit);
  if (cheapestRate) {
    scenarios.push({
      label: "CHEAPEST",
      carrier: cheapestRate.rate.carrier,
      serviceLevel: serviceLevelFor(cheapestRate.rate.carrier),
      estimatedPriceJpy: cheapestRate.rate.price_jpy,
      estimatedDaysMin: cheapestRate.rate.estimated_days_min,
      estimatedDaysMax: cheapestRate.rate.estimated_days_max,
      boxGroups: consolidatedFit.box
        ? [{ boxId: consolidatedFit.box.id, boxName: consolidatedFit.box.name, packageIds: packages.map((p) => p.id) }]
        : [],
      packagingRecommendations: [{ reason: "Remove unnecessary seller packaging to minimize weight and cost." }],
      insuranceRecommendedJpy: null,
      signatureRecommended: false,
      needsManualReview: consolidatedFit.needsManualReview,
    });
  }

  // --- FASTEST ---
  const fastestRate = await fastestRateFor(supabase, country, consolidatedFit);
  if (fastestRate) {
    scenarios.push({
      label: "FASTEST",
      carrier: fastestRate.rate.carrier,
      serviceLevel: serviceLevelFor(fastestRate.rate.carrier),
      estimatedPriceJpy: fastestRate.rate.price_jpy,
      estimatedDaysMin: fastestRate.rate.estimated_days_min,
      estimatedDaysMax: fastestRate.rate.estimated_days_max,
      boxGroups: consolidatedFit.box
        ? [{ boxId: consolidatedFit.box.id, boxName: consolidatedFit.box.name, packageIds: packages.map((p) => p.id) }]
        : [],
      packagingRecommendations: [],
      insuranceRecommendedJpy: null,
      signatureRecommended: false,
      needsManualReview: consolidatedFit.needsManualReview,
    });
  }

  // --- SAFEST ---
  const safestGroups: PackageWithProduct[][] =
    fragileOrHazardPackages.length > 0 && safePackages.length > 0
      ? [fragileOrHazardPackages, safePackages]
      : [packages];

  const safestFits = safestGroups.map((group) => ({ group, fit: fitBoxForPackages(group, boxList) }));
  const safestCombinedActualG = safestFits.reduce((sum, { fit }) => sum + fit.totalWeightG, 0);
  // Billable weight across all boxes in the safest plan, same
  // per-box-then-summed approach as create_shipment_draft.
  let safestBillableG = 0;
  for (const { fit } of safestFits) {
    safestBillableG += fit.box ? computeBillableWeight(fit, fit.box) : fit.totalWeightG;
  }

  const declaredValueSum = packages.reduce(
    (sum, p) => sum + (p.declared_value_jpy ?? p.products?.declared_value_jpy_default ?? 0),
    0
  );

  const safestRate = await cheapestRateFor(
    supabase,
    country,
    { totalWeightG: safestCombinedActualG, totalVolumeCm3: 0, box: null, needsManualReview: false },
    safestBillableG,
    ["JAPAN_POST_SURFACE"] // exclude surface mail from "safest" — no real tracking/insurance in practice
  );

  if (safestRate) {
    scenarios.push({
      label: "SAFEST",
      carrier: safestRate.rate.carrier,
      serviceLevel: serviceLevelFor(safestRate.rate.carrier),
      estimatedPriceJpy: safestRate.rate.price_jpy,
      estimatedDaysMin: safestRate.rate.estimated_days_min,
      estimatedDaysMax: safestRate.rate.estimated_days_max,
      boxGroups: safestFits
        .filter((f) => f.fit.box)
        .map((f) => ({
          boxId: f.fit.box!.id,
          boxName: f.fit.box!.name,
          packageIds: f.group.map((p) => p.id),
        })),
      packagingRecommendations:
        packagingRecommendations.length > 0
          ? packagingRecommendations
          : [{ reason: "Add bubble wrap as standard precaution." }],
      insuranceRecommendedJpy: declaredValueSum > 0 ? declaredValueSum : null,
      signatureRecommended: true,
      needsManualReview: safestFits.some((f) => f.fit.needsManualReview),
    });
  }

  const cheapestScenario = scenarios.find((s) => s.label === "CHEAPEST");
  const bestSavingsJpy =
    !separateEstimateHasGap && cheapestScenario
      ? separateShippingEstimateJpy - cheapestScenario.estimatedPriceJpy
      : null;

  const delayAdvisory =
    (otherExpectedCount ?? 0) > 0
      ? "You have other packages still on their way from Japan. Waiting for them to arrive before shipping could let you consolidate further and save more — though the exact savings depend on their weight, which isn't known until they arrive."
      : null;

  return {
    scenarios,
    separateShippingEstimateJpy: separateEstimateHasGap ? null : separateShippingEstimateJpy,
    bestSavingsJpy,
    delayAdvisory,
    error: null,
  };
}
