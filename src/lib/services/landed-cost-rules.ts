import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export interface LandedCostRule {
  id: string;
  rule_version: string;
  effective_date: string;
  destination_state: string | null;
  shipment_type: string;
  import_tax_percent: number;
  icms_percent: number;
  de_minimis_threshold_usd: number | null;
  source_description: string | null;
  source_url: string | null;
  needs_verification: boolean;
  last_reviewed_at: string;
  carrier_type: string | null;
  currency_rate_basis: string | null;
  customs_value_basis: string | null;
  active: boolean;
  created_at: string;
}

export interface LandedCostRuleInput {
  ruleVersion: string;
  effectiveDate: string;
  destinationState?: string;
  shipmentType: string;
  importTaxPercent: number;
  icmsPercent: number;
  deMinimisThresholdUsd?: number;
  sourceDescription?: string;
  sourceUrl?: string;
  needsVerification: boolean;
  carrierType?: string;
  currencyRateBasis?: string;
  customsValueBasis?: string;
  active: boolean;
}

export async function listLandedCostRules(supabase: SupabaseClient): Promise<ServiceResult<LandedCostRule[]>> {
  const { data, error } = await supabase
    .from("landed_cost_rules")
    .select("*")
    .order("effective_date", { ascending: false })
    .returns<LandedCostRule[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

export async function createLandedCostRule(
  supabase: SupabaseClient,
  userId: string,
  input: LandedCostRuleInput
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("landed_cost_rules")
    .insert({
      rule_version: input.ruleVersion,
      effective_date: input.effectiveDate,
      destination_state: input.destinationState || null,
      shipment_type: input.shipmentType,
      import_tax_percent: input.importTaxPercent,
      icms_percent: input.icmsPercent,
      de_minimis_threshold_usd: input.deMinimisThresholdUsd ?? null,
      source_description: input.sourceDescription || null,
      source_url: input.sourceUrl || null,
      needs_verification: input.needsVerification,
      carrier_type: input.carrierType || null,
      currency_rate_basis: input.currencyRateBasis || null,
      customs_value_basis: input.customsValueBasis || null,
      last_reviewed_at: new Date().toISOString().slice(0, 10),
      active: input.active,
      created_by: userId,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function updateLandedCostRule(
  supabase: SupabaseClient,
  ruleId: string,
  input: LandedCostRuleInput
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("landed_cost_rules")
    .update({
      rule_version: input.ruleVersion,
      effective_date: input.effectiveDate,
      destination_state: input.destinationState || null,
      shipment_type: input.shipmentType,
      import_tax_percent: input.importTaxPercent,
      icms_percent: input.icmsPercent,
      de_minimis_threshold_usd: input.deMinimisThresholdUsd ?? null,
      source_description: input.sourceDescription || null,
      source_url: input.sourceUrl || null,
      needs_verification: input.needsVerification,
      carrier_type: input.carrierType || null,
      currency_rate_basis: input.currencyRateBasis || null,
      customs_value_basis: input.customsValueBasis || null,
      last_reviewed_at: new Date().toISOString().slice(0, 10),
      active: input.active,
    })
    .eq("id", ruleId);

  return { data: null, error: error?.message ?? null };
}

export async function deleteLandedCostRule(supabase: SupabaseClient, ruleId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("landed_cost_rules").delete().eq("id", ruleId);
  return { data: null, error: error?.message ?? null };
}
