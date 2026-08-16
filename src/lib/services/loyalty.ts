import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import type { MembershipTier } from "@/lib/types";

export interface LoyaltyPointTransaction {
  id: string;
  customer_id: string;
  points: number;
  transaction_type: "EARNED" | "REDEEMED" | "ADJUSTED" | "EXPIRED";
  reference_shipment_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface LoyaltySummary {
  tier: MembershipTier;
  pointsBalance: number;
  transactions: LoyaltyPointTransaction[];
}

export async function getMyLoyaltySummary(supabase: SupabaseClient, customerId: string): Promise<LoyaltySummary> {
  const [{ data: profile }, { data: transactions }] = await Promise.all([
    supabase.from("profiles").select("membership_tier, loyalty_points_balance").eq("id", customerId).single(),
    supabase
      .from("loyalty_point_transactions")
      .select("*")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .returns<LoyaltyPointTransaction[]>(),
  ]);

  return {
    tier: (profile?.membership_tier as MembershipTier) ?? "FREE",
    pointsBalance: profile?.loyalty_points_balance ?? 0,
    transactions: transactions ?? [],
  };
}

// --- Staff/admin side ---

/**
 * The only place membership_tier or a manual points adjustment should
 * ever be written from — RLS on profiles ("customer: update own") has
 * no column restriction, so a raw client update would let a customer
 * set their own tier; migration 0049's guard trigger blocks that at
 * the database level regardless of what calls this function, which is
 * the real enforcement boundary, not this service layer. This
 * function just gives staff a clean way to do it correctly.
 */
export async function setMembershipTier(
  supabase: SupabaseClient,
  customerId: string,
  tier: MembershipTier
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("profiles")
    .update({ membership_tier: tier, membership_started_at: new Date().toISOString() })
    .eq("id", customerId);

  return { data: null, error: error?.message ?? null };
}

export async function adjustLoyaltyPoints(
  supabase: SupabaseClient,
  customerId: string,
  points: number,
  notes: string,
  createdBy: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("loyalty_point_transactions").insert({
    customer_id: customerId,
    points,
    transaction_type: "ADJUSTED",
    notes,
    created_by: createdBy,
  });

  return { data: null, error: error?.message ?? null };
}
