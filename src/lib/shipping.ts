import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShippingRate } from "./types";

/**
 * getShippingOptions: matching carrier tiers for a destination and
 * weight, cheapest first. This is a plain lookup — carriers publish
 * fixed price tiers by weight band and destination, they don't compute
 * a price from a formula, so there's no calculation to do beyond the
 * filter and sort.
 */
export async function getShippingOptions(
  supabase: SupabaseClient,
  destinationCountry: string,
  weightG: number
): Promise<ShippingRate[]> {
  const { data, error } = await supabase
    .from("shipping_rates")
    .select("*")
    .ilike("destination_country", destinationCountry)
    .lte("weight_min_g", weightG)
    .gte("weight_max_g", weightG)
    .order("price_jpy", { ascending: true })
    .returns<ShippingRate[]>();

  if (error) throw error;
  return data ?? [];
}

/**
 * The weight a customer actually gets charged on — whichever is
 * higher, total actual or total dimensional, summed across every box
 * in the job (Module 20: multi-box shipments). MUST match the exact
 * formula inside create_shipment_draft (see migration 0034) — if this
 * drifts from that SQL function, a customer could see one price at
 * checkout and get charged a different one when the shipment is
 * actually created, since that function independently recomputes
 * billable weight rather than trusting whatever this returned.
 */
export async function computeBillableWeightG(supabase: SupabaseClient, jobId: string): Promise<number> {
  const { data: jobBoxes } = await supabase
    .from("job_boxes")
    .select("actual_weight_kg, boxes(length_cm, width_cm, height_cm)")
    .eq("job_id", jobId);

  if (!jobBoxes || jobBoxes.length === 0) return 0;

  let actualWeightG = 0;
  let dimensionalWeightG = 0;

  for (const row of jobBoxes) {
    actualWeightG += row.actual_weight_kg * 1000;

    const box = Array.isArray(row.boxes) ? row.boxes[0] : row.boxes;
    if (box) {
      dimensionalWeightG += ((box.length_cm * box.width_cm * box.height_cm) / 5000) * 1000;
    }
  }

  return Math.max(Math.round(actualWeightG), Math.round(dimensionalWeightG));
}
