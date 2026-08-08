"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getShippingOptions } from "@/lib/shipping";
import * as ratesService from "@/lib/services/shipping-rates";
import type { ShippingCarrier, ShippingRate } from "@/lib/types";

export type { RateInput } from "@/lib/services/shipping-rates";

export async function createRate(input: ratesService.RateInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await ratesService.createRate(supabase, input);
  if (!error) revalidatePath("/admin/shipping-rates");
  return { error };
}

export async function updateRate(rateId: string, input: ratesService.RateInput): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await ratesService.updateRate(supabase, rateId, input);
  if (!error) {
    revalidatePath("/admin/shipping-rates");
    revalidatePath(`/admin/shipping-rates/${rateId}`);
  }
  return { error };
}

export async function deleteRate(rateId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await ratesService.deleteRate(supabase, rateId);
  if (!error) revalidatePath("/admin/shipping-rates");
  return { error };
}

export async function testLookup(country: string, weightG: number): Promise<ShippingRate[]> {
  const supabase = await createClient();
  return getShippingOptions(supabase, country, weightG);
}

export async function bulkReplaceRatesForCarrier(
  carrier: ShippingCarrier,
  csvText: string
): Promise<{ error: string | null; imported: number }> {
  const supabase = await createClient();
  const result = await ratesService.bulkReplaceRatesForCarrier(supabase, carrier, csvText);
  if (!result.error) revalidatePath("/admin/shipping-rates");
  return result;
}
