import type { SupabaseClient } from "@supabase/supabase-js";
import type { Package, Product, Box, ShippingCarrier } from "@/lib/types";
import { fitBoxForPackages } from "./packing";
import { getShippingOptions } from "@/lib/shipping";

interface BoxPlan {
  boxId: string | null;
  boxName: string | null;
  packageIds: string[];
  billableWeightG: number;
  cheapestCarrier: ShippingCarrier | null;
  priceJpy: number | null;
  needsManualReview: boolean;
}

export interface ScenarioA {
  label: "ONE_CONSOLIDATED_BOX";
  box: BoxPlan;
  totalDeclaredValueJpy: number;
  trackingNumberCount: 1;
  explanation: string;
}

export interface ScenarioB {
  label: "TWO_OPTIMIZED_BOXES";
  fragileBox: BoxPlan;
  nonFragileBox: BoxPlan;
  totalPriceJpy: number | null;
  trackingNumberCount: 2;
  explanation: string;
}

export interface ScenarioC {
  label: "SEND_URGENT_NOW";
  urgentBox: BoxPlan;
  heldPackageIds: string[];
  explanation: string;
}

export interface ShipmentScenarios {
  scenarioA: ScenarioA | null;
  scenarioB: ScenarioB | null;
  scenarioC: ScenarioC | null;
  error: string | null;
}

async function planBox(
  supabase: SupabaseClient,
  packages: (Package & { products: Product | null })[],
  boxes: Box[],
  destinationCountry: string
): Promise<BoxPlan> {
  if (packages.length === 0) {
    return { boxId: null, boxName: null, packageIds: [], billableWeightG: 0, cheapestCarrier: null, priceJpy: null, needsManualReview: false };
  }

  const fit = fitBoxForPackages(packages, boxes);
  let billableWeightG = fit.totalWeightG;
  if (fit.box) {
    const dimensionalG = Math.round(((fit.box.length_cm * fit.box.width_cm * fit.box.height_cm) / 5000) * 1000);
    billableWeightG = Math.max(fit.totalWeightG, dimensionalG);
  }

  const rates = await getShippingOptions(supabase, destinationCountry, billableWeightG);
  const cheapest = rates[0] ?? null;

  return {
    boxId: fit.box?.id ?? null,
    boxName: fit.box?.name ?? null,
    packageIds: packages.map((p) => p.id),
    billableWeightG,
    cheapestCarrier: cheapest?.carrier ?? null,
    priceJpy: cheapest?.price_jpy ?? null,
    needsManualReview: fit.needsManualReview,
  };
}

/**
 * Section 21's "shipment scenario builder" — a genuinely different
 * axis of comparison than Module 22's Smart Consolidation. Smart
 * Consolidation compares carrier/speed/price trade-offs for the SAME
 * box grouping; this compares different BOX-GROUPING STRATEGIES
 * entirely. Composes already-tested pieces rather than duplicating
 * them: `fitBoxForPackages` (Module 9/22/38) for every box
 * computation, `getShippingOptions` for real pricing, `product.fragile`
 * for Scenario B's split, and Module 39's
 * `package_handling_instructions.hold_for_future_shipment` as the
 * exact urgency signal Scenario C needs — no new customer input
 * required, since the customer already expressed that intent when
 * setting handling instructions.
 *
 * Scenario B/C are explicitly nullable, not forced: if every selected
 * item is fragile (or none are), there's no meaningful fragile/
 * non-fragile split to show; if nothing is flagged
 * hold_for_future_shipment, there's no "urgent now vs. held" split
 * either. Presenting a fake split when the underlying selection
 * doesn't actually support one would defeat the source document's own
 * point — "explain why each plan exists," not manufacture plans that
 * don't apply.
 */
export async function getShipmentScenarios(
  supabase: SupabaseClient,
  customerId: string,
  packageIds: string[]
): Promise<ShipmentScenarios> {
  const { data: profile } = await supabase.from("profiles").select("country").eq("id", customerId).single();
  if (!profile?.country) {
    return { scenarioA: null, scenarioB: null, scenarioC: null, error: "Add a destination country to your profile first" };
  }

  const { data: packages } = await supabase
    .from("packages")
    .select("*, products(*)")
    .in("id", packageIds)
    .returns<(Package & { products: Product | null })[]>();

  const { data: boxes } = await supabase.from("boxes").select("*").eq("active", true).returns<Box[]>();

  if (!packages || packages.length === 0 || !boxes) {
    return { scenarioA: null, scenarioB: null, scenarioC: null, error: "No packages found for this selection" };
  }

  const { data: instructionRows } = await supabase
    .from("package_handling_instructions")
    .select("package_id, hold_for_future_shipment")
    .in("package_id", packageIds);

  const heldPackageIds = new Set(
    (instructionRows ?? []).filter((r) => r.hold_for_future_shipment).map((r) => r.package_id)
  );

  // Scenario A: everything in one box.
  const boxA = await planBox(supabase, packages, boxes, profile.country);
  const scenarioA: ScenarioA = {
    label: "ONE_CONSOLIDATED_BOX",
    box: boxA,
    totalDeclaredValueJpy: packages.reduce((sum, p) => sum + (p.declared_value_jpy ?? 0), 0),
    trackingNumberCount: 1,
    explanation:
      "Everything ships together in a single box — the simplest option, one customs declaration, one tracking number. Total declared value and weight are concentrated in one shipment.",
  };

  // Scenario B: fragile items separated from everything else — only
  // meaningful if the selection actually contains both.
  const fragilePackages = packages.filter((p) => p.products?.fragile);
  const nonFragilePackages = packages.filter((p) => !p.products?.fragile);
  let scenarioB: ScenarioB | null = null;
  if (fragilePackages.length > 0 && nonFragilePackages.length > 0) {
    const [fragileBox, nonFragileBox] = await Promise.all([
      planBox(supabase, fragilePackages, boxes, profile.country),
      planBox(supabase, nonFragilePackages, boxes, profile.country),
    ]);
    const totalPriceJpy =
      fragileBox.priceJpy !== null && nonFragileBox.priceJpy !== null ? fragileBox.priceJpy + nonFragileBox.priceJpy : null;

    scenarioB = {
      label: "TWO_OPTIMIZED_BOXES",
      fragileBox,
      nonFragileBox,
      totalPriceJpy,
      trackingNumberCount: 2,
      explanation:
        "Fragile items ship separately from everything else, reducing the risk of heavier items damaging them in transit. This means two shipping fees and two tracking numbers instead of one.",
    };
  }

  // Scenario C: items not held for a future shipment go now, using
  // the fastest available carrier for that subset; anything the
  // customer already flagged to hold stays in storage.
  const urgentPackages = packages.filter((p) => !heldPackageIds.has(p.id));
  let scenarioC: ScenarioC | null = null;
  if (urgentPackages.length > 0 && heldPackageIds.size > 0) {
    const urgentBox = await planBox(supabase, urgentPackages, boxes, profile.country);
    scenarioC = {
      label: "SEND_URGENT_NOW",
      urgentBox,
      heldPackageIds: Array.from(heldPackageIds),
      explanation: `The ${urgentPackages.length} item${urgentPackages.length === 1 ? "" : "s"} you haven't flagged to hold ship now; the ${heldPackageIds.size} item${heldPackageIds.size === 1 ? "" : "s"} you marked "hold for future shipment" stay in storage. Faster delivery for what you need now, at the cost of a second shipment later for the rest.`,
    };
  }

  return { scenarioA, scenarioB, scenarioC, error: null };
}
