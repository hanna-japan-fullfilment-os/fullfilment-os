import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShippingCarrier, ShippingRate } from "@/lib/types";
import type { ServiceResult } from "./packages";

export interface RateInput {
  carrier: ShippingCarrier;
  destinationCountry: string;
  weightMinG: number;
  weightMaxG: number;
  priceJpy: number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
}

function toRow(input: RateInput) {
  return {
    carrier: input.carrier,
    destination_country: input.destinationCountry,
    weight_min_g: input.weightMinG,
    weight_max_g: input.weightMaxG,
    price_jpy: input.priceJpy,
    estimated_days_min: input.estimatedDaysMin,
    estimated_days_max: input.estimatedDaysMax,
  };
}

export async function listRates(supabase: SupabaseClient): Promise<ServiceResult<ShippingRate[]>> {
  const { data, error } = await supabase
    .from("shipping_rates")
    .select("*")
    .order("carrier")
    .order("destination_country")
    .order("weight_min_g")
    .returns<ShippingRate[]>();
  return { data: data ?? [], error: error?.message ?? null };
}

export async function createRate(supabase: SupabaseClient, input: RateInput): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("shipping_rates").insert(toRow(input));
  return { data: null, error: error?.message ?? null };
}

export async function updateRate(
  supabase: SupabaseClient,
  rateId: string,
  input: RateInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("shipping_rates").update(toRow(input)).eq("id", rateId);
  return { data: null, error: error?.message ?? null };
}

export async function deleteRate(supabase: SupabaseClient, rateId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("shipping_rates").delete().eq("id", rateId);
  return { data: null, error: error?.message ?? null };
}

/**
 * refreshRateTable equivalent (Module 10 spec): there's no real carrier
 * API to pull rates from, so "refresh" here means an admin pastes the
 * carrier's published rate sheet as CSV and this replaces every
 * existing tier for that carrier in one go. Not wrapped in a single DB
 * transaction — see README for why that's an accepted tradeoff for an
 * occasional admin action.
 */
export async function bulkReplaceRatesForCarrier(
  supabase: SupabaseClient,
  carrier: ShippingCarrier,
  csvText: string
): Promise<{ error: string | null; imported: number }> {
  const lines = csvText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.toLowerCase().startsWith("destination_country"));

  if (lines.length === 0) {
    return { error: "No data rows found", imported: 0 };
  }

  const rows: ReturnType<typeof toRow>[] = [];
  for (const [i, line] of lines.entries()) {
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length !== 6) {
      return { error: `Row ${i + 1}: expected 6 columns, got ${parts.length}`, imported: 0 };
    }
    const [destinationCountry, weightMinG, weightMaxG, priceJpy, daysMin, daysMax] = parts;
    const parsed = {
      carrier,
      destinationCountry,
      weightMinG: Number(weightMinG),
      weightMaxG: Number(weightMaxG),
      priceJpy: Number(priceJpy),
      estimatedDaysMin: Number(daysMin),
      estimatedDaysMax: Number(daysMax),
    };
    if (Object.values(parsed).some((v) => typeof v === "number" && !Number.isFinite(v))) {
      return { error: `Row ${i + 1}: contains a non-numeric value where a number was expected`, imported: 0 };
    }
    rows.push(toRow(parsed));
  }

  const { error: deleteError } = await supabase.from("shipping_rates").delete().eq("carrier", carrier);
  if (deleteError) return { error: deleteError.message, imported: 0 };

  const { error: insertError } = await supabase.from("shipping_rates").insert(rows);
  if (insertError) return { error: insertError.message, imported: 0 };

  return { error: null, imported: rows.length };
}
