import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomsPurpose, Shipment, ShippingCarrier } from "@/lib/types";
import type { ServiceResult } from "./packages";
import { createPayment } from "@/lib/payments";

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
 * Thin wrapper around create_shipment_draft (Module 11/17) — price is
 * always looked up fresh from shipping_rates inside that function using
 * the job's real packed weight, never trusted from a client, whether
 * the caller is the web app, a mobile app, or a partner integration.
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
}

/**
 * See src/lib/payments.ts before touching this — the mark_shipment_paid
 * call here only happens directly after a MOCK payment, since there's
 * no real provider webhook yet to trigger it properly. That is safe
 * ONLY because nothing here is a real financial transaction yet. Once a
 * real payment provider is wired in, this needs to move to a
 * server-side webhook handler that verifies the provider's signature —
 * not stay here, callable by the customer's own request.
 */
export async function payForShipment(supabase: SupabaseClient, shipmentId: string): Promise<PayForShipmentResult> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("price_jpy, carrier, status")
    .eq("id", shipmentId)
    .single();

  if (!shipment) return { error: "Shipment not found", mocked: false };
  if (shipment.status !== "PENDING_PAYMENT") {
    return { error: "This shipment isn't awaiting payment", mocked: false };
  }

  const payment = await createPayment(shipment.price_jpy, `Shipment ${shipmentId} via ${shipment.carrier}`);

  if (!payment.ok) {
    return { error: payment.error ?? "Payment failed", mocked: payment.mocked };
  }

  const { error } = await supabase.rpc("mark_shipment_paid", {
    p_shipment_id: shipmentId,
    p_payment_reference: payment.paymentReference,
  });

  if (error) return { error: error.message, mocked: payment.mocked };
  return { error: null, mocked: payment.mocked };
}
