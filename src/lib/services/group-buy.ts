import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { createPaymentCheckoutSession } from "@/lib/payments";

export type GroupBuyStatus = "OPEN" | "MINIMUM_MET" | "FINALIZED" | "CANCELLED";
export type ParticipantPaymentStatus = "PENDING_PAYMENT" | "PAID" | "REFUNDED";

export interface GroupBuyCampaign {
  id: string;
  title: string;
  description: string | null;
  min_participants: number;
  max_participants: number | null;
  deadline: string;
  estimated_price_brl: number;
  final_price_low_brl: number | null;
  final_price_high_brl: number | null;
  refund_conditions: string;
  shipping_estimate_days_min: number | null;
  shipping_estimate_days_max: number | null;
  status: GroupBuyStatus;
  created_at: string;
}

export async function listOpenCampaigns(supabase: SupabaseClient): Promise<GroupBuyCampaign[]> {
  const { data } = await supabase
    .from("group_buy_campaigns")
    .select("*")
    .in("status", ["OPEN", "MINIMUM_MET"])
    .order("deadline", { ascending: true })
    .returns<GroupBuyCampaign[]>();

  return data ?? [];
}

export async function getCampaignWithParticipantCount(
  supabase: SupabaseClient,
  campaignId: string
): Promise<{ campaign: GroupBuyCampaign | null; paidParticipantCount: number }> {
  const [{ data: campaign }, { count }] = await Promise.all([
    supabase.from("group_buy_campaigns").select("*").eq("id", campaignId).single<GroupBuyCampaign>(),
    supabase
      .from("group_buy_participants")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaignId)
      .eq("payment_status", "PAID"),
  ]);

  return { campaign: campaign ?? null, paidParticipantCount: count ?? 0 };
}

/**
 * Section 26's join flow — creates a PENDING_PAYMENT participant row
 * via join_group_buy_campaign() (validates the campaign is actually
 * open, not past deadline, not full), then a real Stripe checkout
 * session, matching the exact pattern already established for
 * shipments (Module 19) and quotations (Module 21). Only the verified
 * webhook can ever mark this participant PAID.
 */
export async function joinCampaign(
  supabase: SupabaseClient,
  campaignId: string,
  quantity: number,
  successUrl: string,
  cancelUrl: string
): Promise<ServiceResult<{ checkoutUrl: string | null }>> {
  const { data: participantId, error: joinError } = await supabase.rpc("join_group_buy_campaign", {
    p_campaign_id: campaignId,
    p_quantity: quantity,
  });

  if (joinError || !participantId) {
    return { data: null, error: joinError?.message ?? "Failed to join campaign" };
  }

  const { data: participant } = await supabase
    .from("group_buy_participants")
    .select("amount_paid_brl")
    .eq("id", participantId)
    .single();

  const result = await createPaymentCheckoutSession(
    "brl",
    participant?.amount_paid_brl ?? 0,
    "Hanna Japan group buy participation",
    { groupBuyParticipantId: participantId },
    successUrl,
    cancelUrl
  );

  if (!result.ok) {
    return { data: null, error: result.error ?? "Failed to create checkout session" };
  }

  return { data: { checkoutUrl: result.checkoutUrl ?? null }, error: null };
}

// --- Staff side ---

export async function createCampaign(
  supabase: SupabaseClient,
  createdBy: string,
  input: {
    title: string;
    description?: string;
    minParticipants: number;
    maxParticipants?: number;
    deadline: string;
    estimatedPriceBrl: number;
    refundConditions: string;
    shippingEstimateDaysMin?: number;
    shippingEstimateDaysMax?: number;
  }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("group_buy_campaigns")
    .insert({
      title: input.title,
      description: input.description || null,
      min_participants: input.minParticipants,
      max_participants: input.maxParticipants ?? null,
      deadline: input.deadline,
      estimated_price_brl: input.estimatedPriceBrl,
      refund_conditions: input.refundConditions,
      shipping_estimate_days_min: input.shippingEstimateDaysMin ?? null,
      shipping_estimate_days_max: input.shippingEstimateDaysMax ?? null,
      created_by: createdBy,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function finalizeCampaign(
  supabase: SupabaseClient,
  campaignId: string,
  outcome: "FINALIZED" | "CANCELLED"
): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("finalize_group_buy_campaign", {
    p_campaign_id: campaignId,
    p_outcome: outcome,
  });

  return { data: null, error: error?.message ?? null };
}

export async function listAllCampaignsForStaff(supabase: SupabaseClient): Promise<GroupBuyCampaign[]> {
  const { data } = await supabase
    .from("group_buy_campaigns")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<GroupBuyCampaign[]>();

  return data ?? [];
}
