import type { SupabaseClient } from "@supabase/supabase-js";
import { fulfillShopifyOrderWithTracking } from "@/lib/shopify-admin";
import { getTrackingUrl } from "@/lib/tracking";

/**
 * Finds every distinct Shopify order among a shipment's packages (a
 * consolidation job can combine packages from multiple Shopify orders,
 * same as it can combine packages from any other source) and pushes the
 * new tracking number to each one. Fire-and-forget, same posture as the
 * customer notification email and partner webhooks this fires
 * alongside — a failed push never blocks or fails the label creation
 * that already succeeded.
 */
export async function pushTrackingToShopifyOrders(supabase: SupabaseClient, shipmentId: string): Promise<void> {
  const { data: shipment } = await supabase
    .from("shipments")
    .select("consolidation_job_id, tracking_number, carrier")
    .eq("id", shipmentId)
    .single();

  if (!shipment?.tracking_number) return;

  const { data: jobPackages } = await supabase
    .from("consolidation_job_packages")
    .select("packages(shopify_order_id)")
    .eq("job_id", shipment.consolidation_job_id);

  const shopifyOrderIds = new Set(
    (jobPackages ?? [])
      .map((row) => {
        const pkg = Array.isArray(row.packages) ? row.packages[0] : row.packages;
        return pkg?.shopify_order_id as string | null | undefined;
      })
      .filter((id): id is string => Boolean(id))
  );

  if (shopifyOrderIds.size === 0) return;

  const trackingUrl = getTrackingUrl(shipment.carrier, shipment.tracking_number);
  const carrierName = shipment.carrier.replace(/_/g, " ");

  await Promise.allSettled(
    Array.from(shopifyOrderIds).map(async (orderId) => {
      const { error } = await fulfillShopifyOrderWithTracking(
        orderId,
        shipment.tracking_number!,
        trackingUrl,
        carrierName
      );
      if (error) {
        console.error(`Failed to push tracking to Shopify order ${orderId}:`, error);
      }
    })
  );
}
