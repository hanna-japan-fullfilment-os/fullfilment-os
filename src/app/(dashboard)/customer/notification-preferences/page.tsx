import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { PreferenceToggle } from "./PreferenceToggle";
import { getAllPreferences } from "@/lib/services/notification-preferences";
import type { NotificationEventType } from "@/lib/services/notification-preferences";

const EVENT_TYPES: NotificationEventType[] = [
  "PURCHASE_COMPLETED", "SELLER_SHIPPED", "PACKAGE_ARRIVED", "INSPECTION_COMPLETED", "PROBLEM_DETECTED",
  "FREE_STORAGE_DEADLINE_APPROACHING", "CONSOLIDATION_RECOMMENDATION_READY", "SHIPPING_QUOTATION_READY",
  "EXCHANGE_RATE_TARGET_REACHED", "CUSTOMS_UPDATE", "DELIVERY_ATTEMPT", "PRICE_DROP", "RESTOCK",
  "AUCTION_ENDING", "REFUND_ISSUED",
];

export default async function NotificationPreferencesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const stored = await getAllPreferences(supabase, user!.id);
  const byEvent = new Map(stored.map((p) => [p.event_type, p]));

  return (
    <div>
      <PageHeader
        eyebrow="Notification Preferences"
        title="Choose what you hear about, and how"
        description="On by default for email and WhatsApp — turn off whatever you don't need. SMS and push aren't available yet in this build; dashboard-only means nothing gets sent externally."
      />

      <div className="overflow-hidden rounded-lg border border-sand-border bg-white/60">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-sand-border text-xs uppercase tracking-wide text-slate-muted">
            <tr>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3 text-center">Email</th>
              <th className="px-4 py-3 text-center">WhatsApp</th>
              <th className="px-4 py-3 text-center">Dashboard only</th>
            </tr>
          </thead>
          <tbody>
            {EVENT_TYPES.map((eventType) => {
              const pref = byEvent.get(eventType);
              return (
                <tr key={eventType} className="border-b border-sand-border last:border-0">
                  <td className="px-4 py-3 text-ink">{eventType.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3 text-center">
                    <PreferenceToggle eventType={eventType} field="email_enabled" checked={pref?.email_enabled ?? true} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <PreferenceToggle eventType={eventType} field="whatsapp_enabled" checked={pref?.whatsapp_enabled ?? true} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <PreferenceToggle eventType={eventType} field="dashboard_only" checked={pref?.dashboard_only ?? false} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
