import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type ProtectionTierKey = "BASIC" | "PURCHASE" | "FULL" | "COLLECTOR";

export interface ProtectionTier {
  tier_key: ProtectionTierKey;
  name: string;
  description: string | null;
  included_features: string[];
  maps_to_inspection_tier: "FREE" | "DETAILED" | "PREMIUM_VIDEO";
  suggests_insurance: boolean;
  suggested_packaging_policy: string | null;
  priority_claims: boolean;
}

export async function listProtectionTiers(supabase: SupabaseClient): Promise<ProtectionTier[]> {
  const { data } = await supabase.from("protection_tiers").select("*").returns<ProtectionTier[]>();
  return data ?? [];
}

export interface ProtectionSelection {
  package_id: string;
  customer_id: string;
  tier_key: ProtectionTierKey;
  selected_at: string;
}

export async function getSelectionForPackage(supabase: SupabaseClient, packageId: string): Promise<ProtectionSelection | null> {
  const { data } = await supabase.from("package_protection_selections").select("*").eq("package_id", packageId).maybeSingle<ProtectionSelection>();
  return data ?? null;
}

/**
 * Section 39's protection tiers — selecting one has exactly one real
 * causal effect: calling Module 24's already-tested
 * request_inspection_tier RPC with the tier's mapped inspection
 * level, the same function the existing per-package inspection
 * request flow already uses. Everything else the tier implies
 * (suggested packaging, suggested insurance, priority claims) is
 * honestly informational, surfaced to staff via the tier definition
 * itself rather than silently auto-applied to systems (Module 38's
 * packaging policy selection, Module 9's shipment insurance) that
 * operate at a different point in the pipeline than package-level
 * tier selection — auto-reaching into those would risk overriding a
 * choice the customer or staff made deliberately somewhere else.
 */
export async function selectProtectionTier(
  supabase: SupabaseClient,
  packageId: string,
  customerId: string,
  tierKey: ProtectionTierKey
): Promise<ServiceResult<null>> {
  const { data: tier } = await supabase.from("protection_tiers").select("maps_to_inspection_tier").eq("tier_key", tierKey).single();

  if (!tier) {
    return { data: null, error: "Unknown protection tier" };
  }

  const { error: selectionError } = await supabase
    .from("package_protection_selections")
    .upsert({ package_id: packageId, customer_id: customerId, tier_key: tierKey }, { onConflict: "package_id" });

  if (selectionError) {
    return { data: null, error: selectionError.message };
  }

  const { error: inspectionError } = await supabase.rpc("request_inspection_tier", {
    p_package_id: packageId,
    p_tier: tier.maps_to_inspection_tier,
  });

  if (inspectionError) {
    return { data: null, error: `Tier selected, but the linked inspection request failed: ${inspectionError.message}` };
  }

  return { data: null, error: null };
}
