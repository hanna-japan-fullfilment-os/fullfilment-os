/**
 * DHL Shipment Tracking API client. No DHL API credentials are
 * available here, so like japan-post.ts, this cannot make a real API
 * call — same honest-stub pattern: a mock that never falsely reports
 * delivery, so the sync job (src/lib/services/tracking-sync.ts) can
 * run against a live database with zero risk of falsely marking a
 * real shipment delivered from fake data.
 *
 * DHL's real tracking API (as of general public documentation) is a
 * REST GET against `api-eu.dhl.com/track/shipments?trackingNumber=...`
 * with an API key header — this stub's shape mirrors what a real
 * implementation would return, but the actual request/response fields
 * are NOT verified against DHL's real API, since no credentials or
 * network access to test against were available. Verify against
 * DHL's real documentation before trusting the real-call branch below
 * if you implement it.
 */
import type { TrackingEvent } from "@/lib/types";

export interface GetDhlTrackingStatusResult {
  ok: boolean;
  mocked: boolean;
  delivered: boolean;
  events: TrackingEvent[];
  error?: string;
}

export async function getDhlTrackingStatus(trackingNumber: string): Promise<GetDhlTrackingStatusResult> {
  if (!process.env.DHL_API_KEY) {
    console.log(`[dhl:mock] tracking lookup for ${trackingNumber} -> IN_TRANSIT (mock, never auto-delivers)`);

    return {
      ok: true,
      mocked: true,
      delivered: false,
      events: [
        {
          status: "IN_TRANSIT",
          description: "Mock tracking — no real DHL API configured",
          location: null,
          occurred_at: new Date().toISOString(),
        },
      ],
    };
  }

  // Real API integration goes here once DHL_API_KEY is set — left
  // unimplemented rather than guessing at DHL's exact response format
  // without credentials to verify against.
  return {
    ok: false,
    mocked: false,
    delivered: false,
    events: [],
    error: "No DHL tracking API integration implemented yet — build and verify against DHL's real docs first",
  };
}
