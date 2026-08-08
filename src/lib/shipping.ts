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
