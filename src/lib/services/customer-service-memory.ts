import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export interface CustomerServiceMemory {
  customer_id: string;
  wants_original_packaging: boolean | null;
  accepts_minor_cosmetic_damage: boolean | null;
  collects_sealed_items: boolean | null;
  keep_invoices_and_documentation: boolean | null;
  preferred_carrier: string | null;
  carrier_price_threshold_brl: number | null;
  notes: string | null;
  updated_at: string;
}

export interface CustomerServiceMemoryInput {
  wantsOriginalPackaging?: boolean | null;
  acceptsMinorCosmeticDamage?: boolean | null;
  collectsSealedItems?: boolean | null;
  keepInvoicesAndDocumentation?: boolean | null;
  preferredCarrier?: string | null;
  carrierPriceThresholdBrl?: number | null;
  notes?: string | null;
}

export async function getMemory(supabase: SupabaseClient, customerId: string): Promise<CustomerServiceMemory | null> {
  const { data } = await supabase.from("customer_service_memory").select("*").eq("customer_id", customerId).maybeSingle<CustomerServiceMemory>();
  return data ?? null;
}

/**
 * Section 60: "Important decisions should remain visible and editable
 * by the customer." One row per customer — an upsert, not a growing
 * log, since these are standing defaults the customer can revise at
 * any time, not one-off historical entries.
 */
export async function upsertMemory(supabase: SupabaseClient, customerId: string, input: CustomerServiceMemoryInput): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("customer_service_memory")
    .upsert(
      {
        customer_id: customerId,
        wants_original_packaging: input.wantsOriginalPackaging,
        accepts_minor_cosmetic_damage: input.acceptsMinorCosmeticDamage,
        collects_sealed_items: input.collectsSealedItems,
        keep_invoices_and_documentation: input.keepInvoicesAndDocumentation,
        preferred_carrier: input.preferredCarrier,
        carrier_price_threshold_brl: input.carrierPriceThresholdBrl,
        notes: input.notes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "customer_id" }
    );

  return { data: null, error: error?.message ?? null };
}
