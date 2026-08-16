import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export interface CarrierRestriction {
  id: string;
  carrier: string;
  hazard_category: string;
  restriction_level: "PROHIBITED" | "RESTRICTED" | "ALLOWED_WITH_LIMITS";
  requires_documentation: boolean;
  notes: string | null;
  source_description: string | null;
  needs_verification: boolean;
  last_reviewed_at: string;
  active: boolean;
  created_at: string;
}

export interface CarrierRestrictionInput {
  carrier: string;
  hazardCategory: string;
  restrictionLevel: "PROHIBITED" | "RESTRICTED" | "ALLOWED_WITH_LIMITS";
  requiresDocumentation: boolean;
  notes?: string;
  sourceDescription?: string;
  needsVerification: boolean;
  active: boolean;
}

export async function listCarrierRestrictions(
  supabase: SupabaseClient
): Promise<ServiceResult<CarrierRestriction[]>> {
  const { data, error } = await supabase
    .from("carrier_restrictions")
    .select("*")
    .order("carrier")
    .order("hazard_category")
    .returns<CarrierRestriction[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export async function upsertCarrierRestriction(
  supabase: SupabaseClient,
  userId: string,
  input: CarrierRestrictionInput
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("carrier_restrictions")
    .upsert(
      {
        carrier: input.carrier,
        hazard_category: input.hazardCategory,
        restriction_level: input.restrictionLevel,
        requires_documentation: input.requiresDocumentation,
        notes: input.notes || null,
        source_description: input.sourceDescription || null,
        needs_verification: input.needsVerification,
        last_reviewed_at: new Date().toISOString().slice(0, 10),
        active: input.active,
        created_by: userId,
      },
      { onConflict: "carrier,hazard_category" }
    )
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function deleteCarrierRestriction(supabase: SupabaseClient, id: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("carrier_restrictions").delete().eq("id", id);
  return { data: null, error: error?.message ?? null };
}
