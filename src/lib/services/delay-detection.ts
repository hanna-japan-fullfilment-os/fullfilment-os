import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import type { LedgerReferenceType } from "./financial-ledger";

export interface OverdueCandidate {
  referenceType: LedgerReferenceType;
  referenceId: string;
  customerId: string;
  description: string;
  expectedDate: string;
  daysOverdue: number;
}

/**
 * Section 35's delay detection — real comparisons against real
 * expected dates already in the schema, surfaced to staff as a review
 * queue rather than auto-generating a customer-facing explanation.
 * "Why" and "what Hanna has done" are inherently human judgment
 * calls — a real person either contacted the seller or didn't — so
 * this function only ever identifies candidates; a human always
 * writes the actual notice (createDelayNotice, below).
 */
export async function findOverdueItems(supabase: SupabaseClient): Promise<OverdueCandidate[]> {
  const today = new Date();
  const candidates: OverdueCandidate[] = [];

  // Seller hasn't shipped by the quotation's own expected_purchase_date —
  // the source document's own example scenario exactly.
  const { data: overdueRequests } = await supabase
    .from("personal_shopping_requests")
    .select("id, customer_id, description, status, quotations(expected_purchase_date, approved_at)")
    .in("status", ["APPROVED", "PURCHASING"])
    .returns<
      { id: string; customer_id: string; description: string; status: string; quotations: { expected_purchase_date: string | null; approved_at: string | null }[] }[]
    >();

  for (const r of overdueRequests ?? []) {
    const approvedQuote = r.quotations.find((q) => q.approved_at && q.expected_purchase_date);
    if (!approvedQuote?.expected_purchase_date) continue;

    const expected = new Date(approvedQuote.expected_purchase_date);
    const daysOverdue = Math.floor((today.getTime() - expected.getTime()) / (1000 * 60 * 60 * 24));
    if (daysOverdue > 0) {
      candidates.push({
        referenceType: "SHOPPING_REQUEST",
        referenceId: r.id,
        customerId: r.customer_id,
        description: r.description,
        expectedDate: approvedQuote.expected_purchase_date,
        daysOverdue,
      });
    }
  }

  // Package expected at the warehouse but still marked EXPECTED past
  // its own expected_arrival_date.
  const { data: overduePackages } = await supabase
    .from("packages")
    .select("id, customer_id, merchant, description, expected_arrival_date")
    .eq("status", "EXPECTED")
    .not("expected_arrival_date", "is", null)
    .returns<{ id: string; customer_id: string; merchant: string | null; description: string | null; expected_arrival_date: string }[]>();

  for (const p of overduePackages ?? []) {
    const expected = new Date(p.expected_arrival_date);
    const daysOverdue = Math.floor((today.getTime() - expected.getTime()) / (1000 * 60 * 60 * 24));
    if (daysOverdue > 0) {
      candidates.push({
        referenceType: "PACKAGE",
        referenceId: p.id,
        customerId: p.customer_id,
        description: p.description || p.merchant || "Package",
        expectedDate: p.expected_arrival_date,
        daysOverdue,
      });
    }
  }

  return candidates;
}

export interface DelayNotice {
  id: string;
  customer_id: string;
  reference_type: LedgerReferenceType;
  reference_id: string;
  stage: string;
  reason: string;
  who_currently_controls: string;
  what_hanna_has_done: string;
  what_action_is_available: string;
  new_estimated_date: string | null;
  compensation_may_apply: boolean;
  compensation_note: string | null;
  status: "ACTIVE" | "RESOLVED";
  created_at: string;
}

export async function createDelayNotice(
  supabase: SupabaseClient,
  createdBy: string,
  input: {
    customerId: string;
    referenceType: LedgerReferenceType;
    referenceId: string;
    stage: string;
    reason: string;
    whoCurrentlyControls: string;
    whatHannaHasDone: string;
    whatActionIsAvailable: string;
    newEstimatedDate?: string;
    compensationMayApply?: boolean;
    compensationNote?: string;
  }
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("delay_notices")
    .insert({
      customer_id: input.customerId,
      reference_type: input.referenceType,
      reference_id: input.referenceId,
      stage: input.stage,
      reason: input.reason,
      who_currently_controls: input.whoCurrentlyControls,
      what_hanna_has_done: input.whatHannaHasDone,
      what_action_is_available: input.whatActionIsAvailable,
      new_estimated_date: input.newEstimatedDate || null,
      compensation_may_apply: input.compensationMayApply ?? false,
      compensation_note: input.compensationNote || null,
      created_by: createdBy,
    })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

export async function listMyDelayNotices(supabase: SupabaseClient, customerId: string): Promise<DelayNotice[]> {
  const { data } = await supabase
    .from("delay_notices")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<DelayNotice[]>();

  return data ?? [];
}

export async function resolveDelayNotice(supabase: SupabaseClient, noticeId: string): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("delay_notices")
    .update({ status: "RESOLVED", resolved_at: new Date().toISOString() })
    .eq("id", noticeId);

  return { data: null, error: error?.message ?? null };
}
