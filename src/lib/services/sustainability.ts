import type { SupabaseClient } from "@supabase/supabase-js";

export interface SustainabilitySummary {
  packagesConsolidated: number;
  packagingVolumeRemovedCm3: number;
  materialsReusedCount: number;
  shippingWeightReductionG: number;
  ecoPackagingSelections: number;
}

/**
 * Section 65: "Show customers: number of packages consolidated,
 * packaging volume removed, estimated material reused, estimated
 * shipping-volume reduction, eco-packaging selections."
 *
 * Three metrics are honestly computed from real dimension data
 * already on packages and boxes — not fabricated estimates.
 * "Packaging volume removed" and "shipping-volume reduction" are two
 * genuinely different lenses on the same real volume difference (sum
 * of what each package would have needed shipped separately, minus
 * the one final box actually used): the former in raw cm³ (packaging
 * material saved), the latter converted to a real dimensional-weight
 * reduction using the exact same /5000*1000 IATA divisor formula
 * already established in shipping.ts, package-digital-twin.ts, and
 * packaging-studio.ts — reused here rather than invented fresh, since
 * dimensional weight is what actually affects shipping cost.
 */
export async function getSustainabilitySummary(supabase: SupabaseClient, customerId: string): Promise<SustainabilitySummary> {
  const { data: jobs } = await supabase
    .from("consolidation_jobs")
    .select("id, reused_packaging_material, boxes(length_cm, width_cm, height_cm), consolidation_job_packages(packages(length_cm, width_cm, height_cm))")
    .eq("customer_id", customerId)
    .eq("status", "PACKED")
    .returns<
      {
        id: string;
        reused_packaging_material: boolean;
        boxes: { length_cm: number; width_cm: number; height_cm: number } | null;
        consolidation_job_packages: { packages: { length_cm: number | null; width_cm: number | null; height_cm: number | null } | null }[];
      }[]
    >();

  let packagesConsolidated = 0;
  let volumeRemovedCm3 = 0;
  let materialsReusedCount = 0;

  for (const job of jobs ?? []) {
    const jobPackages = job.consolidation_job_packages.map((jp) => jp.packages).filter((p): p is NonNullable<typeof p> => Boolean(p));
    packagesConsolidated += jobPackages.length;
    if (job.reused_packaging_material) materialsReusedCount += 1;

    if (!job.boxes || jobPackages.length === 0) continue;

    const individualVolumeCm3 = jobPackages.reduce((sum, p) => sum + (p.length_cm ?? 0) * (p.width_cm ?? 0) * (p.height_cm ?? 0), 0);
    const finalBoxVolumeCm3 = job.boxes.length_cm * job.boxes.width_cm * job.boxes.height_cm;
    const removed = individualVolumeCm3 - finalBoxVolumeCm3;
    if (removed > 0) volumeRemovedCm3 += removed;
  }

  const shippingWeightReductionG = Math.round((volumeRemovedCm3 / 5000) * 1000);

  // Deliberately not filtering on a joined table's column via dot
  // notation (e.g. .eq("packages.customer_id", ...)) — the same
  // unverified-embedded-filter risk identified and rewritten in
  // Modules 56/66/74. Fetching this customer's package IDs first,
  // then filtering directly, is the safe, already-proven pattern.
  const { data: customerPackages } = await supabase.from("packages").select("id").eq("customer_id", customerId).returns<{ id: string }[]>();
  const packageIds = (customerPackages ?? []).map((p) => p.id);

  const { count: ecoPackagingSelections } =
    packageIds.length > 0
      ? await supabase
          .from("package_handling_instructions")
          .select("package_id", { count: "exact", head: true })
          .eq("packaging_preference", "ECO_FRIENDLY_PACKAGING")
          .in("package_id", packageIds)
      : { count: 0 };

  return {
    packagesConsolidated,
    packagingVolumeRemovedCm3: Math.round(volumeRemovedCm3),
    materialsReusedCount,
    shippingWeightReductionG,
    ecoPackagingSelections: ecoPackagingSelections ?? 0,
  };
}
