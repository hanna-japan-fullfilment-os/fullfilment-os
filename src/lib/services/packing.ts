import type { SupabaseClient } from "@supabase/supabase-js";
import type { Box, ConsolidationJob, Package, Product } from "@/lib/types";

// A box is never packed perfectly full — some volume is always lost to
// padding, irregular shapes, and gaps. 0.65 is a conservative starting
// assumption; tune this once there's real packing data to check it
// against.
const PACKING_EFFICIENCY = 0.65;

interface JobPackageRow {
  packages: Package & { products: Product | null };
}

export interface BoxSuggestion {
  box: Box | null;
  totalWeightG: number;
  totalVolumeCm3: number;
  needsManualReview: boolean;
}

/**
 * Sums weight and volume across every package in a job — falling back
 * to the matched product's defaults (Module 8) for any package that
 * wasn't individually weighed/measured — then picks the smallest active
 * box (Module 7) that fits both the weight and a padded volume budget.
 * Boxes are checked smallest-first by volume, so the first fit is also
 * the smallest fit.
 */
export async function selectBoxForJob(supabase: SupabaseClient, jobId: string): Promise<BoxSuggestion> {
  const [{ data: jobPackages }, { data: boxes }] = await Promise.all([
    supabase
      .from("consolidation_job_packages")
      .select("packages(*, products(*))")
      .eq("job_id", jobId)
      .returns<JobPackageRow[]>(),
    supabase.from("boxes").select("*").eq("active", true).returns<Box[]>(),
  ]);

  let totalWeightG = 0;
  let totalVolumeCm3 = 0;

  for (const row of jobPackages ?? []) {
    const p = row.packages;
    const product = p.products;

    totalWeightG += p.weight_g ?? product?.weight_g ?? 0;

    const length = p.length_cm ?? product?.length_cm ?? 0;
    const width = p.width_cm ?? product?.width_cm ?? 0;
    const height = p.height_cm ?? product?.height_cm ?? 0;
    totalVolumeCm3 += length * width * height;
  }

  const sortedBoxes = (boxes ?? []).sort(
    (a, b) => a.length_cm * a.width_cm * a.height_cm - b.length_cm * b.width_cm * b.height_cm
  );

  const fit = sortedBoxes.find((box) => {
    const boxVolume = box.length_cm * box.width_cm * box.height_cm * PACKING_EFFICIENCY;
    const boxWeightG = box.max_weight_kg * 1000;
    return totalWeightG <= boxWeightG && totalVolumeCm3 <= boxVolume;
  });

  return {
    box: fit ?? null,
    totalWeightG,
    totalVolumeCm3,
    needsManualReview: !fit,
  };
}

export interface PackingQueueJob extends ConsolidationJob {
  profiles: { full_name: string; email: string } | null;
  consolidation_job_packages: { packages: Pick<Package, "id" | "merchant"> }[];
}

export async function getPackingQueue(supabase: SupabaseClient): Promise<PackingQueueJob[]> {
  const { data } = await supabase
    .from("consolidation_jobs")
    .select("*, profiles(full_name, email), consolidation_job_packages(packages(id, merchant))")
    .in("status", ["REQUESTED", "PACKING"])
    .order("created_at", { ascending: true })
    .returns<PackingQueueJob[]>();

  return data ?? [];
}

export async function startPacking(supabase: SupabaseClient, jobId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("start_packing", { p_job_id: jobId });
  return { error: error?.message ?? null };
}

export async function confirmPacking(
  supabase: SupabaseClient,
  jobId: string,
  boxId: string,
  actualWeightKg: number
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("confirm_packing", {
    p_job_id: jobId,
    p_box_id: boxId,
    p_actual_weight_kg: actualWeightKg,
  });
  return { error: error?.message ?? null };
}
