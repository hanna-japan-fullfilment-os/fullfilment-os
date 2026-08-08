import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProhibitedItem } from "@/lib/types";
import type { ServiceResult } from "./packages";

export interface ProhibitedItemInput {
  destinationCountry: string;
  itemPattern: string;
  reason: string;
}

export async function listProhibitedItems(supabase: SupabaseClient): Promise<ServiceResult<ProhibitedItem[]>> {
  const { data, error } = await supabase
    .from("prohibited_items")
    .select("*")
    .order("destination_country")
    .returns<ProhibitedItem[]>();
  return { data: data ?? [], error: error?.message ?? null };
}

export async function createProhibitedItem(
  supabase: SupabaseClient,
  userId: string,
  input: ProhibitedItemInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("prohibited_items").insert({
    destination_country: input.destinationCountry,
    item_pattern: input.itemPattern,
    reason: input.reason,
    created_by: userId,
  });
  return { data: null, error: error?.message ?? null };
}

export async function updateProhibitedItem(
  supabase: SupabaseClient,
  id: string,
  input: ProhibitedItemInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("prohibited_items")
    .update({
      destination_country: input.destinationCountry,
      item_pattern: input.itemPattern,
      reason: input.reason,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  return { data: null, error: error?.message ?? null };
}

export async function deleteProhibitedItem(supabase: SupabaseClient, id: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("prohibited_items").delete().eq("id", id);
  return { data: null, error: error?.message ?? null };
}
