import type { SupabaseClient } from "@supabase/supabase-js";
import type { Box } from "@/lib/types";
import type { ServiceResult } from "./packages";

export interface BoxInput {
  name: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  maxWeightKg: number;
  costJpy: number;
  active: boolean;
}

function toBoxRow(input: BoxInput) {
  return {
    name: input.name,
    length_cm: input.lengthCm,
    width_cm: input.widthCm,
    height_cm: input.heightCm,
    max_weight_kg: input.maxWeightKg,
    cost_jpy: input.costJpy,
    active: input.active,
  };
}

export async function listBoxes(supabase: SupabaseClient): Promise<ServiceResult<Box[]>> {
  const { data, error } = await supabase.from("boxes").select("*").order("cost_jpy").returns<Box[]>();
  return { data: data ?? [], error: error?.message ?? null };
}

// RLS ("boxes: admin insert/update/delete") rejects all of these at the
// database if the caller isn't an ADMIN — no separate role check
// needed in application code.
export async function createBox(supabase: SupabaseClient, input: BoxInput): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase.from("boxes").insert(toBoxRow(input)).select("id").single();
  return { data, error: error?.message ?? null };
}

export async function updateBox(
  supabase: SupabaseClient,
  boxId: string,
  input: BoxInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("boxes").update(toBoxRow(input)).eq("id", boxId);
  return { data: null, error: error?.message ?? null };
}

export async function setBoxActive(
  supabase: SupabaseClient,
  boxId: string,
  active: boolean
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("boxes").update({ active }).eq("id", boxId);
  return { data: null, error: error?.message ?? null };
}

export async function deleteBox(supabase: SupabaseClient, boxId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("boxes").delete().eq("id", boxId);
  return { data: null, error: error?.message ?? null };
}
