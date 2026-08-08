import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomsFormThreshold } from "@/lib/types";
import type { ServiceResult } from "./packages";

export interface ThresholdInput {
  destinationCountry: string;
  cn23ThresholdJpy: number;
}

export async function listThresholds(supabase: SupabaseClient): Promise<ServiceResult<CustomsFormThreshold[]>> {
  const { data, error } = await supabase
    .from("customs_form_thresholds")
    .select("*")
    .order("destination_country")
    .returns<CustomsFormThreshold[]>();
  return { data: data ?? [], error: error?.message ?? null };
}

export async function createThreshold(
  supabase: SupabaseClient,
  input: ThresholdInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("customs_form_thresholds").insert({
    destination_country: input.destinationCountry,
    cn23_threshold_jpy: input.cn23ThresholdJpy,
  });
  return { data: null, error: error?.message ?? null };
}

export async function updateThreshold(
  supabase: SupabaseClient,
  id: string,
  input: ThresholdInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("customs_form_thresholds")
    .update({ destination_country: input.destinationCountry, cn23_threshold_jpy: input.cn23ThresholdJpy })
    .eq("id", id);
  return { data: null, error: error?.message ?? null };
}

export async function deleteThreshold(supabase: SupabaseClient, id: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("customs_form_thresholds").delete().eq("id", id);
  return { data: null, error: error?.message ?? null };
}
