import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import { getTrackingUrl } from "@/lib/tracking";
import type { Shipment } from "@/lib/types";

export type NotificationEvent = "TRACKING_ISSUED" | "SHIPPED" | "DELIVERED";

const EVENT_SUBJECT: Record<NotificationEvent, string> = {
  TRACKING_ISSUED: "Your Hanna Japan shipment has a tracking number",
  SHIPPED: "Your Hanna Japan shipment is on its way",
  DELIVERED: "Your Hanna Japan shipment has been delivered",
};

/**
 * Fetches everything needed to notify a customer about their shipment
 * and sends it through both real channels — email and WhatsApp
 * (Section 1: "proactive WhatsApp, email and app notifications
 * whenever the status changes"). The return value reflects the email
 * outcome specifically, since existing callers already check `.mocked`
 * against that contract — WhatsApp is fired alongside as an additional
 * best-effort channel, same "never blocks the underlying transition"
 * posture as everything else in this codebase.
 */
export async function sendShipmentNotification(
  supabase: SupabaseClient,
  shipmentId: string,
  event: NotificationEvent
): Promise<{ error: string | null; mocked: boolean }> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("*, profiles(full_name, email, phone)")
    .eq("id", shipmentId)
    .single<Shipment & { profiles: { full_name: string; email: string; phone: string | null } | null }>();

  if (!shipment || !shipment.profiles) {
    return { error: "Shipment or customer not found", mocked: false };
  }

  const trackingLine = shipment.tracking_number
    ? `Tracking number: ${shipment.tracking_number}\nTrack it here: ${getTrackingUrl(shipment.carrier, shipment.tracking_number)}`
    : "";

  const bodyByEvent: Record<NotificationEvent, string> = {
    TRACKING_ISSUED: `Hi ${shipment.profiles.full_name},\n\nYour shipment via ${shipment.carrier.replace(/_/g, " ")} now has a tracking number.\n\n${trackingLine}\n\n— Hanna Japan`,
    SHIPPED: `Hi ${shipment.profiles.full_name},\n\nYour shipment has left Hanna Japan Warehouse.\n\n${trackingLine}\n\n— Hanna Japan`,
    DELIVERED: `Hi ${shipment.profiles.full_name},\n\nYour shipment has been marked delivered. We hope it arrived in great shape!\n\n${trackingLine}\n\n— Hanna Japan`,
  };

  const subject = EVENT_SUBJECT[event];
  const body = bodyByEvent[event];

  const result = await sendEmail({ to: shipment.profiles.email, subject, body });

  if (shipment.profiles.phone) {
    await sendWhatsAppMessage(shipment.profiles.phone, `${subject}\n\n${body}`);
  }

  return { error: result.ok ? null : (result.error ?? "Email not sent"), mocked: result.mocked };
}

export async function markShipmentShipped(
  supabase: SupabaseClient,
  shipmentId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("mark_shipment_shipped", { p_shipment_id: shipmentId });
  if (error) return { error: error.message };

  await sendShipmentNotification(supabase, shipmentId, "SHIPPED");
  return { error: null };
}

export async function markShipmentDelivered(
  supabase: SupabaseClient,
  shipmentId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("mark_shipment_delivered", { p_shipment_id: shipmentId });
  if (error) return { error: error.message };

  await sendShipmentNotification(supabase, shipmentId, "DELIVERED");
  return { error: null };
}
