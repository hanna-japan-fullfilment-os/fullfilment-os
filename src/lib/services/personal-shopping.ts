import type { SupabaseClient } from "@supabase/supabase-js";
import type { PersonalShoppingRequest, PurchaseMode, Quotation } from "@/lib/types";
import type { ServiceResult } from "./packages";
import { createPaymentCheckoutSession } from "@/lib/payments";
import { notifyCustomer } from "@/lib/notify";
import { notifyCustomerForEvent } from "./notification-preferences";
import { recordPriceObservation } from "./price-intelligence";

export interface CreateShoppingRequestInput {
  productUrl?: string;
  screenshotUrl?: string;
  description: string;
  size?: string;
  color?: string;
  model?: string;
  budgetJpy?: number;
  preferredDeadline?: string;
  purchaseMode?: PurchaseMode;
  modeDetails?: Record<string, unknown>;
  routineId?: string;
  routineStepOrder?: number;
  routineStepName?: string;
  giftRequestId?: string;
  referringCollectionId?: string;
}

export async function createShoppingRequest(
  supabase: SupabaseClient,
  customerId: string,
  input: CreateShoppingRequestInput
): Promise<ServiceResult<PersonalShoppingRequest>> {
  if (!input.description.trim()) {
    return { data: null, error: "A description of what you're looking for is required" };
  }

  const { data, error } = await supabase
    .from("personal_shopping_requests")
    .insert({
      customer_id: customerId,
      product_url: input.productUrl || null,
      screenshot_url: input.screenshotUrl || null,
      description: input.description,
      size: input.size || null,
      color: input.color || null,
      model: input.model || null,
      budget_jpy: input.budgetJpy ?? null,
      preferred_deadline: input.preferredDeadline || null,
      purchase_mode: input.purchaseMode || "BUY_FOR_ME",
      mode_details: input.modeDetails || {},
      routine_id: input.routineId || null,
      routine_step_order: input.routineStepOrder ?? null,
      routine_step_name: input.routineStepName || null,
      gift_request_id: input.giftRequestId || null,
      referring_collection_id: input.referringCollectionId || null,
    })
    .select()
    .single<PersonalShoppingRequest>();

  return { data, error: error?.message ?? null };
}

export async function listMyShoppingRequests(
  supabase: SupabaseClient,
  customerId: string
): Promise<ServiceResult<(PersonalShoppingRequest & { quotations: Quotation[] })[]>> {
  const { data, error } = await supabase
    .from("personal_shopping_requests")
    .select("*, quotations(*)")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  return { data: data ?? [], error: error?.message ?? null };
}

export async function cancelShoppingRequest(
  supabase: SupabaseClient,
  requestId: string
): Promise<ServiceResult<null>> {
  // RLS ("personal_shopping_requests: customer cancel own") enforces
  // this only succeeds while the request is still REQUESTED or QUOTED
  // — a customer can't cancel their way out of an already-approved,
  // already-paid purchase.
  const { error } = await supabase
    .from("personal_shopping_requests")
    .update({ status: "CANCELLED" })
    .eq("id", requestId);

  return { data: null, error: error?.message ?? null };
}

export interface ApproveQuotationResult {
  error: string | null;
  mocked: boolean;
  checkoutUrl: string | null;
}

/**
 * Same security property as shipment payment (Module 19): this does
 * NOT mark the quotation approved. It creates a Stripe Checkout
 * Session and returns a URL to redirect the customer to — only the
 * verified webhook (mark_quotation_approved, called from
 * /api/webhooks/stripe) actually approves it, after Stripe confirms
 * the charge. Charged in BRL, not JPY — the quotation's estimated
 * total is what the customer sees and agrees to pay.
 */
export async function approveQuotation(
  supabase: SupabaseClient,
  quotationId: string,
  successUrl: string,
  cancelUrl: string
): Promise<ApproveQuotationResult> {
  const { data: quotation } = await supabase
    .from("quotations")
    .select("estimated_total_brl, request_id, expires_at, approved_at")
    .eq("id", quotationId)
    .single();

  if (!quotation) return { error: "Quotation not found", mocked: false, checkoutUrl: null };
  if (quotation.approved_at) {
    return { error: "This quotation was already approved", mocked: false, checkoutUrl: null };
  }
  if (new Date(quotation.expires_at) < new Date()) {
    return { error: "This quotation has expired — ask for a new one", mocked: false, checkoutUrl: null };
  }

  const session = await createPaymentCheckoutSession(
    "brl",
    quotation.estimated_total_brl,
    `Personal shopping request`,
    { quotationId },
    successUrl,
    cancelUrl
  );

  if (!session.ok) {
    return { error: session.error ?? "Payment failed", mocked: session.mocked, checkoutUrl: null };
  }

  if (!session.mocked) {
    return { error: null, mocked: false, checkoutUrl: session.checkoutUrl };
  }

  const { error } = await supabase.rpc("mark_quotation_approved", {
    p_quotation_id: quotationId,
    p_payment_reference: session.sessionId,
  });

  if (error) return { error: error.message, mocked: true, checkoutUrl: null };

  await sendQuotationApprovedEmail(supabase, quotationId);

  return { error: null, mocked: true, checkoutUrl: null };
}

/**
 * Shared by both payment paths: the mock path above (called directly),
 * and the real Stripe webhook (src/app/api/webhooks/stripe/route.ts,
 * called after mark_quotation_approved succeeds there too) — one
 * implementation of "tell the customer their purchase is confirmed,"
 * regardless of which path actually completed the payment.
 */
export async function sendQuotationApprovedEmail(supabase: SupabaseClient, quotationId: string): Promise<void> {
  const { data: quotation } = await supabase
    .from("quotations")
    .select(
      "estimated_total_brl, request_id, personal_shopping_requests(description, customer_id, profiles(full_name, email, phone))"
    )
    .eq("id", quotationId)
    .single();

  const request = quotation?.personal_shopping_requests as unknown as {
    description: string;
    customer_id: string;
    profiles: { full_name: string; email: string; phone: string | null } | null;
  } | null;
  const profile = request?.profiles;

  if (profile && quotation && request) {
    await notifyCustomerForEvent(
      supabase,
      request.customer_id,
      "PURCHASE_COMPLETED",
      { email: profile.email, phone: profile.phone, fullName: profile.full_name },
      "Payment confirmed — we're purchasing your item",
      `Hi ${profile.full_name},\n\nYour payment of R$${quotation.estimated_total_brl.toFixed(2)} for "${request?.description}" is confirmed. Our team will purchase it shortly and keep you updated.\n\n— Hanna Japan`
    );
  }
}

// --- Staff side ---

export async function listShoppingRequestsForStaff(supabase: SupabaseClient): Promise<
  ServiceResult<
    (PersonalShoppingRequest & {
      profiles: { full_name: string; email: string } | null;
      quotations: Quotation[];
    })[]
  >
> {
  const { data, error } = await supabase
    .from("personal_shopping_requests")
    .select("*, profiles(full_name, email), quotations(*)")
    .order("created_at", { ascending: false });

  return { data: data ?? [], error: error?.message ?? null };
}

export interface CreateQuotationInput {
  productPriceJpy: number;
  domesticShippingJpy: number;
  serviceFeeJpy: number;
  estimatedIntlShippingJpy: number;
  estimatedImportTaxBrl: number;
  exchangeRateUsed: number;
  estimatedTotalBrl: number;
  expectedPurchaseDate?: string;
  expectedDeliveryDate?: string;
  quotationType?: "ESTIMATED" | "PROTECTED";
  protectionPremiumJpy?: number;
  guaranteedComponentLabels?: string[];
  variableComponentLabels?: string[];
  estimatedTotalBrlLow?: number;
  estimatedTotalBrlHigh?: number;
}

export async function createQuotation(
  supabase: SupabaseClient,
  requestId: string,
  input: CreateQuotationInput
): Promise<ServiceResult<string>> {
  const { data, error } = await supabase.rpc("create_quotation", {
    p_request_id: requestId,
    p_product_price_jpy: input.productPriceJpy,
    p_domestic_shipping_jpy: input.domesticShippingJpy,
    p_service_fee_jpy: input.serviceFeeJpy,
    p_estimated_intl_shipping_jpy: input.estimatedIntlShippingJpy,
    p_estimated_import_tax_brl: input.estimatedImportTaxBrl,
    p_exchange_rate_used: input.exchangeRateUsed,
    p_estimated_total_brl: input.estimatedTotalBrl,
    p_expected_purchase_date: input.expectedPurchaseDate || null,
    p_expected_delivery_date: input.expectedDeliveryDate || null,
    p_quotation_type: input.quotationType || "ESTIMATED",
    p_protection_premium_jpy: input.protectionPremiumJpy ?? null,
    p_guaranteed_component_labels: input.guaranteedComponentLabels ?? null,
    p_variable_component_labels: input.variableComponentLabels ?? null,
    p_estimated_total_brl_low: input.estimatedTotalBrlLow ?? null,
    p_estimated_total_brl_high: input.estimatedTotalBrlHigh ?? null,
  });

  if (error) return { data: null, error: error.message };

  // Best-effort — the quotation is already created regardless of
  // whether this succeeds. Section 1's spec explicitly asks for
  // proactive notification whenever status changes; this is that,
  // for the single most decision-relevant transition (a customer
  // can't act on a quote they don't know exists).
  const { data: request } = await supabase
    .from("personal_shopping_requests")
    .select("customer_id, description, profiles(full_name, email, phone)")
    .eq("id", requestId)
    .single();

  const profile = request?.profiles as unknown as { full_name: string; email: string; phone: string | null } | null;
  if (profile) {
    await notifyCustomer(
      { email: profile.email, phone: profile.phone, fullName: profile.full_name },
      "Your Hanna Japan quotation is ready",
      `Hi ${profile.full_name},\n\nWe've priced out your request for "${request?.description}":\n\nEstimated total: R$${input.estimatedTotalBrl.toFixed(2)}\n\nLog in to review the full breakdown and approve if you'd like us to proceed.\n\n— Hanna Japan`
    );
  }

  // Module 35 — Section 16's price-history system: a quotation is a
  // staff-verified real price, the highest-trust observation source.
  // Best-effort, same reasoning as the notification above — the
  // quotation itself is already created regardless of whether this
  // succeeds.
  if (request?.description) {
    recordPriceObservation(supabase, {
      productName: request.description,
      source: "QUOTATION",
      priceJpy: input.productPriceJpy,
    }).catch(() => {});
  }

  return { data: data as string, error: null };
}

export async function markRequestPurchasing(
  supabase: SupabaseClient,
  requestId: string
): Promise<ServiceResult<null>> {
  const { error } = await supabase.rpc("mark_request_purchasing", { p_request_id: requestId });
  return { data: null, error: error?.message ?? null };
}

export async function markRequestPurchased(
  supabase: SupabaseClient,
  requestId: string,
  trackingNumber: string,
  merchant: string,
  declaredValueJpy: number
): Promise<ServiceResult<string>> {
  const { data, error } = await supabase.rpc("mark_request_purchased", {
    p_request_id: requestId,
    p_tracking_number: trackingNumber,
    p_merchant: merchant,
    p_declared_value_jpy: declaredValueJpy,
  });

  if (error) return { data: null, error: error.message };

  const { data: request } = await supabase
    .from("personal_shopping_requests")
    .select("description, profiles(full_name, email, phone)")
    .eq("id", requestId)
    .single();

  const profile = request?.profiles as unknown as { full_name: string; email: string; phone: string | null } | null;
  if (profile) {
    await notifyCustomer(
      { email: profile.email, phone: profile.phone, fullName: profile.full_name },
      "We bought it! Your item is on its way to our warehouse",
      `Hi ${profile.full_name},\n\nWe've purchased "${request?.description}" from ${merchant}. It's now on its way to our Japan warehouse — you'll see it appear in your package list once it arrives.\n\n— Hanna Japan`
    );
  }

  return { data: data as string, error: null };
}
