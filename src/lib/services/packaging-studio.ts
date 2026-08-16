import type { SupabaseClient } from "@supabase/supabase-js";
import type { Package, Product, Box } from "@/lib/types";
import { fitBoxForPackages } from "./packing";

export type PackagingPolicy = "ECONOMY" | "BALANCED" | "COLLECTOR" | "MAXIMUM_PROTECTION" | "ECO";

interface PolicyDefinition {
  label: string;
  bullets: string[];
  // Illustrative operational parameters Hanna sets itself (not an
  // externally-verified fact needing a "needs_verification" flag the
  // way carrier_restrictions or landed_cost_rules do) — real enough to
  // drive a real box-fit and price computation, but tunable by
  // operations without implying they're independently researched.
  extraWeightG: number;
  extraDimensionCmPerSide: number;
  protectiveForFragile: boolean;
}

const POLICY_DEFINITIONS: Record<PackagingPolicy, PolicyDefinition> = {
  ECONOMY: {
    label: "Economy packing",
    bullets: ["Remove unnecessary external packaging", "Minimize volume and weight", "Keep essential protection"],
    extraWeightG: 20,
    extraDimensionCmPerSide: 0,
    protectiveForFragile: false,
  },
  BALANCED: {
    label: "Balanced packing",
    bullets: ["Reduce volume", "Preserve important retail packaging", "Add normal protection"],
    extraWeightG: 80,
    extraDimensionCmPerSide: 1,
    protectiveForFragile: true,
  },
  COLLECTOR: {
    label: "Collector packing",
    bullets: [
      "Preserve original boxes",
      "Protect corners and seals",
      "Use moisture protection",
      "Avoid labels directly on collectible packaging",
    ],
    extraWeightG: 120,
    extraDimensionCmPerSide: 2,
    protectiveForFragile: true,
  },
  MAXIMUM_PROTECTION: {
    label: "Maximum protection",
    bullets: [
      "Reinforced exterior box",
      "Internal dividers",
      "Bubble protection",
      "Waterproof liner",
      "Extra handling labels",
    ],
    extraWeightG: 250,
    extraDimensionCmPerSide: 3,
    protectiveForFragile: true,
  },
  ECO: {
    label: "Eco packing",
    bullets: ["Reuse suitable materials", "Minimize plastic", "Use recyclable filler where practical"],
    extraWeightG: 60,
    extraDimensionCmPerSide: 1,
    protectiveForFragile: true,
  },
};

export interface PackagingPolicyOption {
  policy: PackagingPolicy;
  label: string;
  bullets: string[];
  fitsBoxId: string | null;
  fitsBoxName: string | null;
  estimatedWeightG: number;
  billableWeightG: number | null;
  estimatedPriceJpy: number | null;
  needsManualReview: boolean;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  riskNote: string;
}

/**
 * Section 19's "packaging studio" — a customer picks one policy for
 * the whole shipment instead of toggling isolated add-ons. Composes
 * the exact same `fitBoxForPackages` function Module 9/22 already
 * built and tested, run once per policy against synthesized packages
 * whose weight/dimensions are inflated by that policy's real padding
 * overhead — so the box each policy actually needs, and therefore its
 * real price impact, comes from the same tested logic every other box
 * decision in this codebase uses, not a separate estimate.
 */
export async function getPackagingPolicyComparison(
  supabase: SupabaseClient,
  packageIds: string[],
  destinationCountry: string,
  carrier: string
): Promise<PackagingPolicyOption[]> {
  const { data: packages } = await supabase
    .from("packages")
    .select("*, products(*)")
    .in("id", packageIds)
    .returns<(Package & { products: Product | null })[]>();

  const [{ data: boxes }, { data: rates }] = await Promise.all([
    supabase.from("boxes").select("*").eq("active", true).returns<Box[]>(),
    supabase
      .from("shipping_rates")
      .select("*")
      .eq("destination_country", destinationCountry)
      .eq("carrier", carrier)
      .returns<{ weight_min_g: number; weight_max_g: number; price_jpy: number }[]>(),
  ]);

  if (!packages || packages.length === 0 || !boxes) {
    return [];
  }

  const hasFragileItems = packages.some((p) => p.products?.fragile);

  return (Object.keys(POLICY_DEFINITIONS) as PackagingPolicy[]).map((policy) => {
    const def = POLICY_DEFINITIONS[policy];

    const adjustedPackages = packages.map((p) => ({
      ...p,
      weight_g: (p.weight_g ?? p.products?.weight_g ?? 0) + def.extraWeightG,
      length_cm: (p.length_cm ?? p.products?.length_cm ?? 0) + def.extraDimensionCmPerSide * 2,
      width_cm: (p.width_cm ?? p.products?.width_cm ?? 0) + def.extraDimensionCmPerSide * 2,
      height_cm: (p.height_cm ?? p.products?.height_cm ?? 0) + def.extraDimensionCmPerSide * 2,
    }));

    const fit = fitBoxForPackages(adjustedPackages, boxes);

    // Same dimensional-weight-vs-actual-weight max used throughout
    // this codebase (Module 9/22's computeBillableWeight) — the
    // heavier box needed by a bulkier policy can itself push billable
    // weight up even before accounting for the padding's own weight.
    let billableWeightG: number | null = null;
    let estimatedPriceJpy: number | null = null;
    if (fit.box) {
      const dimensionalG = Math.round(((fit.box.length_cm * fit.box.width_cm * fit.box.height_cm) / 5000) * 1000);
      billableWeightG = Math.max(fit.totalWeightG, dimensionalG);

      const matchingRate = (rates ?? []).find(
        (r) => billableWeightG! >= r.weight_min_g && billableWeightG! <= r.weight_max_g
      );
      estimatedPriceJpy = matchingRate?.price_jpy ?? null;
    }

    let riskLevel: "LOW" | "MEDIUM" | "HIGH" = "LOW";
    let riskNote = "Standard handling risk.";
    if (hasFragileItems) {
      if (!def.protectiveForFragile) {
        riskLevel = "HIGH";
        riskNote = "This shipment includes fragile items — this policy provides minimal extra protection.";
      } else if (policy === "BALANCED" || policy === "ECO") {
        riskLevel = "MEDIUM";
        riskNote = "Normal protection for fragile items — adequate for most cases.";
      } else {
        riskLevel = "LOW";
        riskNote = "Strong protection for fragile items.";
      }
    }

    return {
      policy,
      label: def.label,
      bullets: def.bullets,
      fitsBoxId: fit.box?.id ?? null,
      fitsBoxName: fit.box?.name ?? null,
      estimatedWeightG: fit.totalWeightG,
      billableWeightG,
      estimatedPriceJpy,
      needsManualReview: fit.needsManualReview,
      riskLevel,
      riskNote,
    };
  });
}
