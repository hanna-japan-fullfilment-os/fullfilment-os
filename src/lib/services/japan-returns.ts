import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";

export type JapanReturnStatus = "REQUESTED" | "QUOTED" | "CUSTOMER_APPROVED" | "PROCESSING" | "COMPLETE" | "DECLINED";

export interface JapanReturnQuote {
  id: string;
  package_id: string;
  customer_id: string;
  seller_return_deadline: string | null;
  seller_acceptance_requirements: string | null;
  japan_return_shipping_jpy: number | null;
  hanna_handling_fee_jpy: number | null;
  non_refundable_costs_jpy: number;
  non_refundable_notes: string | null;
  expected_refund_jpy: number | null;
  status: JapanReturnStatus;
  created_at: string;
  quoted_at: string | null;
}

export async function requestReturnQuote(
  supabase: SupabaseClient,
  packageId: string,
  customerId: string
): Promise<ServiceResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("japan_return_quotes")
    .insert({ package_id: packageId, customer_id: customerId })
    .select("id")
    .single();

  return { data, error: error?.message ?? null };
}

/**
 * Section 42's real cost breakdown. expected_refund_jpy is computed
 * from real numbers, not typed in freehand by staff, when the package
 * links back to a real quotation (Module 21's
 * personal_shopping_request_id → quotations.product_price_jpy) —
 * original price minus Japan-side return shipping minus Hanna's fee
 * minus any non-refundable costs. Falls back to null honestly when no
 * linked quotation exists to compute from, rather than guessing.
 */
export async function submitReturnQuote(
  supabase: SupabaseClient,
  quoteId: string,
  staffId: string,
  input: {
    sellerReturnDeadline?: string;
    sellerAcceptanceRequirements?: string;
    japanReturnShippingJpy: number;
    hannaHandlingFeeJpy: number;
    nonRefundableCostsJpy?: number;
    nonRefundableNotes?: string;
  }
): Promise<ServiceResult<{ expectedRefundJpy: number | null }>> {
  const { data: quote } = await supabase.from("japan_return_quotes").select("package_id").eq("id", quoteId).single();
  if (!quote) return { data: null, error: "Return quote not found" };

  const { data: pkg } = await supabase
    .from("packages")
    .select("declared_value_jpy, personal_shopping_request_id")
    .eq("id", quote.package_id)
    .single();

  let originalPriceJpy: number | null = pkg?.declared_value_jpy ?? null;

  if (!originalPriceJpy && pkg?.personal_shopping_request_id) {
    const { data: quotation } = await supabase
      .from("quotations")
      .select("product_price_jpy")
      .eq("request_id", pkg.personal_shopping_request_id)
      .not("approved_at", "is", null)
      .order("approved_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    originalPriceJpy = quotation?.product_price_jpy ?? null;
  }

  const nonRefundable = input.nonRefundableCostsJpy ?? 0;
  const expectedRefundJpy =
    originalPriceJpy !== null
      ? Math.max(0, originalPriceJpy - input.japanReturnShippingJpy - input.hannaHandlingFeeJpy - nonRefundable)
      : null;

  const { error } = await supabase
    .from("japan_return_quotes")
    .update({
      seller_return_deadline: input.sellerReturnDeadline || null,
      seller_acceptance_requirements: input.sellerAcceptanceRequirements || null,
      japan_return_shipping_jpy: input.japanReturnShippingJpy,
      hanna_handling_fee_jpy: input.hannaHandlingFeeJpy,
      non_refundable_costs_jpy: nonRefundable,
      non_refundable_notes: input.nonRefundableNotes || null,
      expected_refund_jpy: expectedRefundJpy,
      status: "QUOTED",
      quoted_by: staffId,
      quoted_at: new Date().toISOString(),
    })
    .eq("id", quoteId);

  if (error) return { data: null, error: error.message };
  return { data: { expectedRefundJpy }, error: null };
}

export async function respondToReturnQuote(
  supabase: SupabaseClient,
  quoteId: string,
  approve: boolean
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("japan_return_quotes")
    .update({ status: approve ? "CUSTOMER_APPROVED" : "DECLINED" })
    .eq("id", quoteId);

  return { data: null, error: error?.message ?? null };
}

export async function getQuoteForPackage(supabase: SupabaseClient, packageId: string): Promise<JapanReturnQuote | null> {
  const { data } = await supabase
    .from("japan_return_quotes")
    .select("*")
    .eq("package_id", packageId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<JapanReturnQuote>();

  return data ?? null;
}

export async function listPendingReturnQuotes(supabase: SupabaseClient): Promise<(JapanReturnQuote & { customerName: string })[]> {
  const { data } = await supabase
    .from("japan_return_quotes")
    .select("*, profiles(full_name)")
    .in("status", ["REQUESTED", "QUOTED"])
    .order("created_at", { ascending: true })
    .returns<(JapanReturnQuote & { profiles: { full_name: string } | null })[]>();

  return (data ?? []).map((q) => {
    const { profiles, ...rest } = q;
    return { ...rest, customerName: profiles?.full_name ?? "Unknown" };
  });
}
