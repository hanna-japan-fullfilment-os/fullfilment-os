import type { SupabaseClient } from "@supabase/supabase-js";
import { getJapanPostTrackingStatus } from "@/lib/japan-post";
import { getDhlTrackingStatus } from "@/lib/dhl";
import { getFedexTrackingStatus } from "@/lib/fedex";
import type { TrackingEvent } from "@/lib/types";
import { markShipmentDelivered } from "./notifications";

export interface SyncResult {
  checked: number;
  delivered: number;
  skipped: number;
  errors: { shipmentId: string; error: string }[];
}

interface CarrierTrackingResult {
  ok: boolean;
  delivered: boolean;
  events: TrackingEvent[];
  error?: string;
}

async function checkCarrierTracking(carrier: string, trackingNumber: string): Promise<CarrierTrackingResult> {
  switch (carrier) {
    case "JAPAN_POST_EMS":
    case "JAPAN_POST_SURFACE":
      return getJapanPostTrackingStatus(trackingNumber);
    case "DHL":
      return getDhlTrackingStatus(trackingNumber);
    case "FEDEX":
      return getFedexTrackingStatus(trackingNumber);
    default:
      return { ok: false, delivered: false, events: [], error: `Unknown carrier: ${carrier}` };
  }
}

/**
 * The automated replacement for "staff manually clicks mark
 * delivered" (Module 14's original design). Checks every shipment
 * currently SHIPPED against its carrier's tracking API, records
 * events, and calls markShipmentDelivered (same function the manual
 * button calls — one implementation, whether a human or this job
 * triggers it) when the carrier reports delivery.
 *
 * All four carriers (Japan Post EMS/Surface, DHL, FedEx) have a
 * tracking client now — Japan Post's is the only one with logic
 * verified against a real database fixture; DHL/FedEx mirror the same
 * honest-stub pattern but their real-call branches are unverified
 * against actual carrier docs (see src/lib/dhl.ts, src/lib/fedex.ts).
 * All three mocks share the same safety property: none of them will
 * ever falsely report delivery without real credentials configured.
 *
 * Designed to be called from a scheduled job (Vercel Cron — see
 * src/app/api/cron/sync-tracking/route.ts), not directly by users.
 */
export async function syncShipmentTracking(supabase: SupabaseClient): Promise<SyncResult> {
  const { data: shipments, error } = await supabase
    .from("shipments")
    .select("id, carrier, tracking_number, tracking_events")
    .eq("status", "SHIPPED")
    .not("tracking_number", "is", null);

  if (error || !shipments) {
    return {
      checked: 0,
      delivered: 0,
      skipped: 0,
      errors: [{ shipmentId: "n/a", error: error?.message ?? "Query failed" }],
    };
  }

  const result: SyncResult = { checked: 0, delivered: 0, skipped: 0, errors: [] };

  for (const shipment of shipments) {
    result.checked++;

    const status = await checkCarrierTracking(shipment.carrier, shipment.tracking_number!);

    if (!status.ok) {
      result.errors.push({ shipmentId: shipment.id, error: status.error ?? "Tracking lookup failed" });
      continue;
    }

    const existingEvents = (shipment.tracking_events as TrackingEvent[]) ?? [];
    const mergedEvents = [...status.events, ...existingEvents];

    await supabase
      .from("shipments")
      .update({
        tracking_events: mergedEvents,
        last_tracking_check_at: new Date().toISOString(),
      })
      .eq("id", shipment.id);

    if (status.delivered) {
      const { error: deliverError } = await markShipmentDelivered(supabase, shipment.id);
      if (deliverError) {
        result.errors.push({ shipmentId: shipment.id, error: deliverError });
      } else {
        result.delivered++;
      }
    }
  }

  return result;
}
