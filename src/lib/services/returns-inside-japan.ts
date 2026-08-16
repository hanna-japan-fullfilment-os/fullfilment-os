import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type ReturnRequestStatus = "EVALUATING" | "RETURN_REQUESTED" | "RETURNED_TO_SELLER" | "REFUND_RECEIVED" | "ALTERNATIVE_CHOSEN" | "CANCELLED";

export interface ReturnRequest {
  id: string;
  package_id: string;
  customer_id: string;
  claim_id: string | null;
  seller_return_deadline: string | null;
  seller_acceptance_requirements: string | null;
  estimated_jp_return_shipping_jpy: number | null;
  hanna_handling_fee_jpy: number | null;
  seller_refund_amount_jpy: number | null;
  non_refundable_notes: string | null;
  alternative_chosen: string | null;
  status: ReturnRequestStatus;
  created_at: string;
}

export async function createReturnRequest(supabase: SupabaseClient, packageId: string, customerId: string): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("return_requests")
    .insert({ package_id: packageId, customer_id: customerId })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function getReturnRequestForPackage(supabase: SupabaseClient, packageId: string): Promise<ReturnRequest | null> {
  const { data } = await supabase
    .from("return_requests")
    .select("*")
    .eq("package_id", packageId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ReturnRequest>();

  return data ?? null;
}

export interface UpdateReturnRequestInput {
  sellerReturnDeadline?: string;
  sellerAcceptanceRequirements?: string;
  estimatedJpReturnShippingJpy?: number;
  hannaHandlingFeeJpy?: number;
  sellerRefundAmountJpy?: number;
  nonRefundableNotes?: string;
  alternativeChosen?: string;
  status?: ReturnRequestStatus;
}

export async function updateReturnRequest(
  supabase: SupabaseClient,
  returnRequestId: string,
  input: UpdateReturnRequestInput
): Promise<ServiceResult<null>> {
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.sellerReturnDeadline !== undefined) update.seller_return_deadline = input.sellerReturnDeadline;
  if (input.sellerAcceptanceRequirements !== undefined) update.seller_acceptance_requirements = input.sellerAcceptanceRequirements;
  if (input.estimatedJpReturnShippingJpy !== undefined) update.estimated_jp_return_shipping_jpy = input.estimatedJpReturnShippingJpy;
  if (input.hannaHandlingFeeJpy !== undefined) update.hanna_handling_fee_jpy = input.hannaHandlingFeeJpy;
  if (input.sellerRefundAmountJpy !== undefined) update.seller_refund_amount_jpy = input.sellerRefundAmountJpy;
  if (input.nonRefundableNotes !== undefined) update.non_refundable_notes = input.nonRefundableNotes;
  if (input.alternativeChosen !== undefined) update.alternative_chosen = input.alternativeChosen;
  if (input.status !== undefined) update.status = input.status;

  const { error } = await supabase.from("return_requests").update(update).eq("id", returnRequestId);
  return { data: null, error: error?.message ?? null };
}

export interface OriginalPaymentContext {
  originalPaidBrl: number | null;
}

/**
 * "Non-refundable costs" only means something concrete next to what
 * was actually paid — reuses Module 42's real financial ledger
 * (PRODUCT_PAYMENT entries reference QUOTATION, not PACKAGE directly,
 * so this traces package → personal_shopping_request → quotation →
 * ledger entry) rather than showing an isolated fee breakdown with no
 * anchor to reality.
 */
export async function getOriginalPaymentContext(supabase: SupabaseClient, packageId: string): Promise<OriginalPaymentContext> {
  const { data: pkg } = await supabase.from("packages").select("personal_shopping_request_id").eq("id", packageId).single();

  if (!pkg?.personal_shopping_request_id) return { originalPaidBrl: null };

  const { data: quotation } = await supabase
    .from("quotations")
    .select("id")
    .eq("request_id", pkg.personal_shopping_request_id)
    .not("approved_at", "is", null)
    .maybeSingle();

  if (!quotation) return { originalPaidBrl: null };

  const { data: entry } = await supabase
    .from("financial_ledger_entries")
    .select("amount")
    .eq("reference_type", "QUOTATION")
    .eq("reference_id", quotation.id)
    .eq("entry_type", "PRODUCT_PAYMENT")
    .maybeSingle<{ amount: number }>();

  return { originalPaidBrl: entry?.amount ?? null };
}
