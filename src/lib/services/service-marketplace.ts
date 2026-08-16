import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { createPaymentCheckoutSession } from "@/lib/payments";

export type MarketplaceServiceType =
  | "AUTHENTICATION" | "ELECTRONICS_TESTING" | "CLOTHING_MEASUREMENTS" | "SNEAKER_CONDITION_INSPECTION"
  | "WATCH_INSPECTION" | "BEAUTY_INGREDIENT_ANALYSIS" | "COLLECTIBLE_GRADING_PREPARATION"
  | "JAPANESE_WARRANTY_REGISTRATION" | "ENGRAVING" | "GIFT_WRAPPING" | "REPAIR" | "CLEANING" | "PROFESSIONAL_PHOTOGRAPHY";
export type ServiceRequestStatus =
  | "REQUESTED" | "CONFIRMED" | "PENDING_PAYMENT" | "OUT_FOR_SERVICE" | "COMPLETED" | "RETURNED_TO_WAREHOUSE" | "CANCELLED";

export interface ServiceRequest {
  id: string;
  package_id: string;
  customer_id: string;
  service_type: MarketplaceServiceType;
  provider_name: string | null;
  price_jpy: number | null;
  payment_id: string | null;
  status: ServiceRequestStatus;
  customer_notes: string | null;
  staff_notes: string | null;
  requested_at: string;
  sent_out_at: string | null;
  completed_at: string | null;
  returned_at: string | null;
}

export async function createServiceRequest(
  supabase: SupabaseClient,
  customerId: string,
  input: { packageId: string; serviceType: MarketplaceServiceType; customerNotes?: string }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("service_requests")
    .insert({ package_id: input.packageId, customer_id: customerId, service_type: input.serviceType, customer_notes: input.customerNotes || null })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMyServiceRequests(supabase: SupabaseClient, customerId: string): Promise<ServiceRequest[]> {
  const { data } = await supabase
    .from("service_requests")
    .select("*")
    .eq("customer_id", customerId)
    .order("requested_at", { ascending: false })
    .returns<ServiceRequest[]>();

  return data ?? [];
}

export async function listActiveServiceRequestsForStaff(supabase: SupabaseClient): Promise<(ServiceRequest & { customerName: string })[]> {
  const { data } = await supabase
    .from("service_requests")
    .select("*, profiles(full_name)")
    .not("status", "in", "(RETURNED_TO_WAREHOUSE,CANCELLED)")
    .order("requested_at", { ascending: true })
    .returns<(ServiceRequest & { profiles: { full_name: string } | null })[]>();

  return (data ?? []).map((r) => {
    const { profiles, ...rest } = r;
    return { ...rest, customerName: profiles?.full_name ?? "Unknown" };
  });
}

/** Staff-only, enforced inside the database function itself too, verified live. */
export async function confirmRequest(supabase: SupabaseClient, requestId: string, providerName: string, priceJpy: number): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("confirm_service_request", { p_request_id: requestId, p_provider_name: providerName, p_price_jpy: priceJpy });
  return { data: null, error: error?.message ?? null };
}

/**
 * Real Stripe checkout for the confirmed price — reuses
 * createPaymentCheckoutSession, the same function every other real
 * payment flow in this build uses. The package only genuinely moves
 * to OUT_FOR_SERVICE once the webhook confirms payment
 * (confirm_service_payment), never here.
 */
export async function startServiceCheckout(
  request: ServiceRequest,
  serviceTypeLabel: string,
  origin: string
): Promise<{ checkoutUrl: string | null; mocked: boolean; error?: string }> {
  if (request.status !== "PENDING_PAYMENT" || request.price_jpy === null) {
    return { checkoutUrl: null, mocked: false, error: "Request is not ready for payment" };
  }

  const checkout = await createPaymentCheckoutSession(
    "jpy",
    request.price_jpy,
    `Service: ${serviceTypeLabel}`,
    { serviceRequestId: request.id },
    `${origin}/customer/services?payment=success`,
    `${origin}/customer/services/${request.id}?payment=cancelled`
  );

  if (!checkout.ok) return { checkoutUrl: null, mocked: false, error: checkout.error ?? "Checkout session creation failed" };
  return { checkoutUrl: checkout.checkoutUrl ?? null, mocked: checkout.mocked };
}

export async function markCompleted(supabase: SupabaseClient, requestId: string, staffNotes?: string): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("service_requests")
    .update({ status: "COMPLETED", completed_at: new Date().toISOString(), staff_notes: staffNotes || null })
    .eq("id", requestId)
    .eq("status", "OUT_FOR_SERVICE");

  return { data: null, error: error?.message ?? null };
}

/**
 * Staff-only, enforced inside the database function itself. The real
 * "Hanna coordinates the service and tracks the product before
 * returning it to the warehouse" moment — verified live to correctly
 * transition both the request and the actual package back to a real
 * warehouse status.
 */
export async function returnToWarehouse(supabase: SupabaseClient, requestId: string, returnPackageStatus: string): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("return_service_request_to_warehouse", { p_request_id: requestId, p_return_package_status: returnPackageStatus });
  return { data: null, error: error?.message ?? null };
}
