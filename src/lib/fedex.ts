/**
 * FedEx Track API client. No FedEx API credentials are available here,
 * so like japan-post.ts and dhl.ts, this cannot make a real API call —
 * same honest-stub pattern: a mock that never falsely reports
 * delivery, so the sync job (src/lib/services/tracking-sync.ts) can
 * run against a live database with zero risk of falsely marking a
 * real shipment delivered from fake data.
 *
 * FedEx's real Track API uses OAuth2 (a separate token-exchange step
 * before the actual tracking call, unlike DHL/Japan Post's simpler
 * API-key-header pattern) — this stub's shape mirrors what a real
 * implementation would return, but the actual OAuth flow and response
 * fields are NOT verified against FedEx's real API, since no
 * credentials or network access to test against were available.
 * Verify against FedEx's real documentation before trusting the
 * real-call branch below if you implement it.
 */
import type { TrackingEvent } from "@/lib/types";

export interface GetFedexTrackingStatusResult {
  ok: boolean;
  mocked: boolean;
  delivered: boolean;
  events: TrackingEvent[];
  error?: string;
}

export async function getFedexTrackingStatus(trackingNumber: string): Promise<GetFedexTrackingStatusResult> {
  if (!process.env.FEDEX_API_KEY) {
    console.log(`[fedex:mock] tracking lookup for ${trackingNumber} -> IN_TRANSIT (mock, never auto-delivers)`);

    return {
      ok: true,
      mocked: true,
      delivered: false,
      events: [
        {
          status: "IN_TRANSIT",
          description: "Mock tracking — no real FedEx API configured",
          location: null,
          occurred_at: new Date().toISOString(),
        },
      ],
    };
  }

  // Real API integration goes here once FEDEX_API_KEY (and
  // FEDEX_API_SECRET, needed for the OAuth2 token exchange) are set —
  // left unimplemented rather than guessing at FedEx's exact
  // request/response format without credentials to verify against.
  return {
    ok: false,
    mocked: false,
    delivered: false,
    events: [],
    error: "No FedEx tracking API integration implemented yet — build and verify against FedEx's real docs first",
  };
}
