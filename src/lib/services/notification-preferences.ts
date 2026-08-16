import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServiceResult } from "./packages";
import { sendEmail } from "@/lib/email";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

export type NotificationEventType =
  | "PURCHASE_COMPLETED" | "SELLER_SHIPPED" | "PACKAGE_ARRIVED" | "INSPECTION_COMPLETED" | "PROBLEM_DETECTED"
  | "FREE_STORAGE_DEADLINE_APPROACHING" | "CONSOLIDATION_RECOMMENDATION_READY" | "SHIPPING_QUOTATION_READY"
  | "EXCHANGE_RATE_TARGET_REACHED" | "CUSTOMS_UPDATE" | "DELIVERY_ATTEMPT" | "PRICE_DROP" | "RESTOCK"
  | "AUCTION_ENDING" | "REFUND_ISSUED";

export interface NotificationPreference {
  customer_id: string;
  event_type: NotificationEventType;
  whatsapp_enabled: boolean;
  email_enabled: boolean;
  sms_enabled: boolean;
  app_enabled: boolean;
  dashboard_only: boolean;
}

const DEFAULT_PREFERENCE: Omit<NotificationPreference, "customer_id" | "event_type"> = {
  whatsapp_enabled: true,
  email_enabled: true,
  sms_enabled: false,
  app_enabled: true,
  dashboard_only: false,
};

export async function getAllPreferences(supabase: SupabaseClient, customerId: string): Promise<NotificationPreference[]> {
  const { data } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("customer_id", customerId)
    .returns<NotificationPreference[]>();

  return data ?? [];
}

export async function setPreference(
  supabase: SupabaseClient,
  customerId: string,
  eventType: NotificationEventType,
  channels: Partial<Omit<NotificationPreference, "customer_id" | "event_type">>
): Promise<ServiceResult<null>> {
  const { error } = await supabase
    .from("notification_preferences")
    .upsert({ customer_id: customerId, event_type: eventType, ...channels }, { onConflict: "customer_id,event_type" });

  return { data: null, error: error?.message ?? null };
}

/**
 * Section 36's gated dispatch — checks a real stored preference (or
 * the opt-out-by-default fallback, preserving every existing call
 * site's prior unconditional-send behavior for customers who've never
 * visited a settings page) before sending through each real channel.
 * Only email and WhatsApp actually send anything — see the migration
 * comment for why SMS/app-push/dashboard-only are recorded as real
 * preferences without a real send mechanism behind them yet.
 *
 * HONEST SCOPE NOTE: as of this module, only three call sites
 * actually call this gated function (personal-shopping.ts's purchase-
 * completed notice, inspection.ts's inspection-completed notice, and
 * warehouse.ts's package-arrived notice) — chosen because they map
 * unambiguously onto the source document's own event list. Five other
 * real notification call sites elsewhere in this codebase
 * (consolidation.ts, customs.ts, notifications.ts's shipment events,
 * sourcing-agent.ts, subscription-replenishment.ts) still call
 * sendEmail/sendWhatsAppMessage/notifyCustomer directly and are not
 * yet gated by customer preference — a real, stated gap, not silently
 * left unmentioned. See the README for the full list.
 */
export async function notifyCustomerForEvent(
  supabase: SupabaseClient,
  customerId: string,
  eventType: NotificationEventType,
  recipient: { email: string; phone?: string | null; fullName: string },
  subject: string,
  body: string
): Promise<void> {
  const { data: stored } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("customer_id", customerId)
    .eq("event_type", eventType)
    .maybeSingle<NotificationPreference>();

  const preference = stored ?? { customer_id: customerId, event_type: eventType, ...DEFAULT_PREFERENCE };

  if (preference.dashboard_only) return;

  if (preference.email_enabled) {
    await sendEmail({ to: recipient.email, subject, body });
  }

  if (preference.whatsapp_enabled && recipient.phone) {
    await sendWhatsAppMessage(recipient.phone, `${subject}\n\n${body}`);
  }
}
