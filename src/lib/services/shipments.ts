import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomsPurpose, Shipment, ShippingCarrier } from "@/lib/types";
import type { ServiceResult } from "./packages";
import { createPaymentCheckoutSession } from "@/lib/payments";

export async function listShipmentsForCustomer(
  supabase: SupabaseClient,
  customerId: string
): Promise<ServiceResult<Shipment[]>> {
  const { data, error } = await supabase
    .from("shipments")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .returns<Shipment[]>();

  return { data: data ?? [], error: error?.message ?? null };
}

/**
 * Thin wrapper around create_shipment_draft (Module 11/17/19) — price
 * (using billable weight, whichever is higher of actual/dimensional)
 * is always looked up fresh inside that function using the job's real
 * packed weight, never trusted from a client, whether the caller is
 * the web app, a mobile app, or a partner integration.
 */
export async function createShipment(
  supabase: SupabaseClient,
  jobId: string,
  carrier: ShippingCarrier,
  customsPurpose: CustomsPurpose
): Promise<ServiceResult<string>> {
  const { data, error } = await supabase.rpc("create_shipment_draft", {
    p_job_id: jobId,
    p_carrier: carrier,
    p_customs_purpose: customsPurpose,
  });

  if (error) return { data: null, error: error.message };
  return { data: data as string, error: null };
}

export interface PayForShipmentResult {
  error: string | null;
  mocked: boolean;
  /**
   * Non-null only for a real (non-mocked) Stripe session — the caller
   * must redirect the customer's browser here. Null for the mocked
   * path, where the shipment is already marked PAID by the time this
   * returns (see src/lib/payments.ts for why that shortcut is safe
   * only in the mock case).
   */
  checkoutUrl: string | null;
}

/**
 * See src/lib/payments.ts before touching this. The real-payment path
 * deliberately does NOT call mark_shipment_paid — only the verified
 * Stripe webhook (src/app/api/webhooks/stripe/route.ts) does that,
 * since a customer's browser reaching a "success" URL proves nothing
 * about whether they actually paid. Only the mocked path (no
 * STRIPE_SECRET_KEY configured) marks paid immediately here, and that
 * shortcut is safe only because it isn't a real financial transaction.
 */
export async function payForShipment(
  supabase: SupabaseClient,
  shipmentId: string,
  successUrl: string,
  cancelUrl: string
): Promise<PayForShipmentResult> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("price_jpy, carrier, status")
    .eq("id", shipmentId)
    .single();

  if (!shipment) return { error: "Shipment not found", mocked: false, checkoutUrl: null };
  if (shipment.status !== "PENDING_PAYMENT") {
    return { error: "This shipment isn't awaiting payment", mocked: false, checkoutUrl: null };
  }

  const session = await createPaymentCheckoutSession(
    "jpy",
    shipment.price_jpy,
    `Shipment ${shipmentId} via ${shipment.carrier}`,
    { shipmentId },
    successUrl,
    cancelUrl
  );

  if (!session.ok) {
    return { error: session.error ?? "Payment failed", mocked: session.mocked, checkoutUrl: null };
  }

  if (!session.mocked) {
    // Real Stripe session created — do NOT mark paid. The customer
    // needs to be redirected to session.checkoutUrl; only the webhook
    // marks this paid once Stripe confirms the charge.
    return { error: null, mocked: false, checkoutUrl: session.checkoutUrl };
  }

  const { error } = await supabase.rpc("mark_shipment_paid", {
    p_shipment_id: shipmentId,
    p_payment_reference: session.sessionId,
  });

  if (error) return { error: error.message, mocked: true, checkoutUrl: null };
  return { error: null, mocked: true, checkoutUrl: null };
}
