import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { createPaymentCheckoutSession } from "@/lib/payments";

export type StoreVisitStatus =
  | "SUBMITTED" | "AVAILABILITY_CONFIRMED" | "SPENDING_AUTHORIZED" | "VISIT_IN_PROGRESS"
  | "AWAITING_CUSTOMER_APPROVAL" | "APPROVED_FOR_PURCHASE" | "PURCHASED" | "DECLINED_BY_CUSTOMER" | "UNAVAILABLE";

export interface StoreVisitRequest {
  id: string;
  customer_id: string;
  product_or_store_description: string;
  status: StoreVisitStatus;
  service_fee_jpy: number | null;
  spending_limit_jpy: number | null;
  observed_price_jpy: number | null;
  staff_notes: string | null;
  created_at: string;
  updated_at: string;
}

export async function createStoreVisitRequest(
  supabase: SupabaseClient,
  customerId: string,
  description: string
): Promise<ServiceResult<{ id: string }>> {
  if (!description.trim()) return { data: null, error: "Describe the product or store" };

  const { data, error } = await supabase
    .from("store_visit_requests")
    .insert({ customer_id: customerId, product_or_store_description: description })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMyStoreVisitRequests(supabase: SupabaseClient, customerId: string): Promise<StoreVisitRequest[]> {
  const { data } = await supabase
    .from("store_visit_requests")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<StoreVisitRequest[]>();

  return data ?? [];
}

export async function listActiveStoreVisitRequestsForStaff(supabase: SupabaseClient): Promise<(StoreVisitRequest & { customerName: string })[]> {
  const { data } = await supabase
    .from("store_visit_requests")
    .select("*, profiles(full_name)")
    .not("status", "in", "(PURCHASED,DECLINED_BY_CUSTOMER,UNAVAILABLE)")
    .order("created_at", { ascending: true })
    .returns<(StoreVisitRequest & { profiles: { full_name: string } | null })[]>();

  return (data ?? []).map((r) => {
    const { profiles, ...rest } = r;
    return { ...rest, customerName: profiles?.full_name ?? "Unknown" };
  });
}

export interface StoreVisitMedia {
  id: string;
  request_id: string;
  media_type: "PHOTO" | "VIDEO";
  media_url: string;
  notes: string | null;
  uploaded_at: string;
}

export async function listMedia(supabase: SupabaseClient, requestId: string): Promise<StoreVisitMedia[]> {
  const { data } = await supabase
    .from("store_visit_media")
    .select("*")
    .eq("request_id", requestId)
    .order("uploaded_at", { ascending: true })
    .returns<StoreVisitMedia[]>();

  return data ?? [];
}

export async function uploadMedia(
  supabase: SupabaseClient,
  requestId: string,
  uploadedBy: string,
  input: { mediaType: "PHOTO" | "VIDEO"; mediaUrl: string; notes?: string }
): Promise<ServiceResult<null>> {
  const { error } = await supabase.from("store_visit_media").insert({
    request_id: requestId,
    media_type: input.mediaType,
    media_url: input.mediaUrl,
    notes: input.notes || null,
    uploaded_by: uploadedBy,
  });

  return { data: null, error: error?.message ?? null };
}

// --- Real, server-enforced state transitions (see the migration) ---

export async function confirmAvailability(supabase: SupabaseClient, requestId: string, serviceFeeJpy: number): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("confirm_store_visit_availability", { p_request_id: requestId, p_service_fee_jpy: serviceFeeJpy });
  return { data: null, error: error?.message ?? null };
}

export async function authorizeSpending(supabase: SupabaseClient, requestId: string, spendingLimitJpy: number): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("authorize_store_visit_spending", { p_request_id: requestId, p_spending_limit_jpy: spendingLimitJpy });
  return { data: null, error: error?.message ?? null };
}

export async function recordFinding(supabase: SupabaseClient, requestId: string, observedPriceJpy: number): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("record_store_visit_finding", { p_request_id: requestId, p_observed_price_jpy: observedPriceJpy });
  return { data: null, error: error?.message ?? null };
}

/**
 * The real ceiling enforcement this whole workflow exists for —
 * observed price + service fee must not exceed the customer's own
 * authorized limit, enforced inside the database function itself,
 * verified live against both a rejected over-limit case and an
 * accepted in-budget one.
 */
export async function approvePurchase(supabase: SupabaseClient, requestId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("approve_store_visit_purchase", { p_request_id: requestId });
  return { data: null, error: error?.message ?? null };
}

/**
 * Real Stripe checkout for the actual final amount (observed price +
 * service fee) — reuses createPaymentCheckoutSession, the same
 * function every other real payment flow in this build uses.
 * Ownership of "purchased" only becomes real once the webhook
 * confirms payment (complete_store_visit_purchase), never here.
 */
export async function startPurchaseCheckout(
  supabase: SupabaseClient,
  request: StoreVisitRequest,
  origin: string
): Promise<{ checkoutUrl: string | null; mocked: boolean; error?: string }> {
  if (request.status !== "APPROVED_FOR_PURCHASE" || request.observed_price_jpy === null || request.service_fee_jpy === null) {
    return { checkoutUrl: null, mocked: false, error: "Request is not approved for purchase" };
  }

  const totalJpy = request.observed_price_jpy + request.service_fee_jpy;

  const checkout = await createPaymentCheckoutSession(
    "jpy",
    totalJpy,
    request.product_or_store_description,
    { storeVisitRequestId: request.id },
    `${origin}/customer/store-visits?purchase=success`,
    `${origin}/customer/store-visits/${request.id}?purchase=cancelled`
  );

  if (!checkout.ok) return { checkoutUrl: null, mocked: false, error: checkout.error ?? "Checkout session creation failed" };
  return { checkoutUrl: checkout.checkoutUrl ?? null, mocked: checkout.mocked };
}
