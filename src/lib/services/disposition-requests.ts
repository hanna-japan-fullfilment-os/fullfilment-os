import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { createReturnRequest } from "./returns-inside-japan";

export type DispositionType =
  | "RELIST_JP_MARKETPLACE" | "SELL_TO_HANNA_CUSTOMER" | "RETURN_TO_SELLER" | "DONATE" | "RECYCLE" | "DISPOSE" | "HOLD_FOR_FUTURE_SHIPMENT";

export type DispositionStatus = "REQUESTED" | "IN_PROGRESS" | "COMPLETE" | "CANCELLED";

export interface DispositionRequest {
  id: string;
  package_id: string;
  customer_id: string;
  disposition_type: DispositionType;
  return_request_id: string | null;
  resale_fee_jpy: number | null;
  proceeds_jpy: number | null;
  notes: string | null;
  status: DispositionStatus;
  created_at: string;
}

/**
 * Section 43's disposition menu. Choosing RETURN_TO_SELLER composes
 * Module 61's real return flow directly (creates a genuine
 * return_requests row and links it) rather than duplicating deadline/
 * shipping/fee/refund tracking here — those fields only make sense
 * for the seller-return case. SELL_TO_HANNA_CUSTOMER records the
 * customer's intent only; Section 44 (Hanna internal marketplace,
 * next) builds the actual listing/browsing/checkout mechanism this
 * forward-references.
 */
export async function createDispositionRequest(
  supabase: SupabaseClient,
  packageId: string,
  customerId: string,
  dispositionType: DispositionType
): Promise<ServiceResult<{ id: string }>> {
  let returnRequestId: string | undefined;

  if (dispositionType === "RETURN_TO_SELLER") {
    const returnResult = await createReturnRequest(supabase, packageId, customerId);
    if (returnResult.error) return { data: null, error: returnResult.error };
    returnRequestId = returnResult.data?.id;
  }

  const { data, error } = await supabase
    .from("disposition_requests")
    .insert({ package_id: packageId, customer_id: customerId, disposition_type: dispositionType, return_request_id: returnRequestId || null })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function getDispositionRequestForPackage(supabase: SupabaseClient, packageId: string): Promise<DispositionRequest | null> {
  const { data } = await supabase
    .from("disposition_requests")
    .select("*")
    .eq("package_id", packageId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<DispositionRequest>();

  return data ?? null;
}

export interface UpdateDispositionInput {
  status?: DispositionStatus;
  resaleFeeJpy?: number;
  proceedsJpy?: number;
  notes?: string;
}

export async function updateDispositionRequest(
  supabase: SupabaseClient,
  dispositionId: string,
  input: UpdateDispositionInput
): Promise<ServiceResult<null>> {
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.status !== undefined) update.status = input.status;
  if (input.resaleFeeJpy !== undefined) update.resale_fee_jpy = input.resaleFeeJpy;
  if (input.proceedsJpy !== undefined) update.proceeds_jpy = input.proceedsJpy;
  if (input.notes !== undefined) update.notes = input.notes;

  const { error } = await supabase.from("disposition_requests").update(update).eq("id", dispositionId);
  return { data: null, error: error?.message ?? null };
}
