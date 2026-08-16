/**
 * Minimal Japan Post shipment creation client. No sandbox or production
 * credentials are available here, so this cannot make a real API call —
 * and this is the highest-stakes stub in the codebase to get wrong,
 * since a real call here creates a physical, non-cancellable shipping
 * label. Rather than guess at Japan Post's actual API shape, this
 * simulates a plausible response (a fake but correctly-formatted-looking
 * tracking number) and clearly reports `mocked: true`.
 *
 * BEFORE WIRING IN THE REAL API:
 *   - Get JAPAN_POST_API_KEY (or whatever credential it needs) from
 *     Japan Post's SANDBOX environment first, never production.
 *   - Every caller of this function already treats failure as a normal,
 *     handled case, so implementing the real call is a one-file change.
 *   - Do not remove the `mocked` flag from the result shape — callers
 *     use it to label mock tracking numbers/labels clearly in the UI so
 *     staff never mistake a test label for a real one.
 */
import type { TrackingEvent } from "@/lib/types";

export interface CreateJapanPostShipmentInput {
  recipientName: string;
  addressLines: string[];
  weightG: number;
  contentsDescription: string;
  declaredValueJpy: number;
  serviceLevel: string;
}

export interface CreateJapanPostShipmentResult {
  ok: boolean;
  mocked: boolean;
  trackingNumber: string;
  japanPostShipmentId: string;
  error?: string;
}

export async function createJapanPostShipment(
  input: CreateJapanPostShipmentInput
): Promise<CreateJapanPostShipmentResult> {
  if (!process.env.JAPAN_POST_API_KEY) {
    // EM##########JP is the real format Japan Post EMS tracking numbers
    // follow — mimicking the shape makes the mock realistic to test UI
    // rendering against, it does not make it a real, trackable number.
    const digits = Math.floor(100000000 + Math.random() * 900000000);
    const mockTrackingNumber = `EM${digits}JP`;

    console.log(
      `[japan-post:mock] shipment for ${input.recipientName}, ${input.weightG}g, ` +
        `${input.serviceLevel} -> ${mockTrackingNumber}`
    );

    return {
      ok: true,
      mocked: true,
      trackingNumber: mockTrackingNumber,
      japanPostShipmentId: `mock_${crypto.randomUUID()}`,
    };
  }

  // Real API integration goes here once JAPAN_POST_API_KEY is set —
  // left unimplemented rather than guessing at Japan Post's actual
  // request/response format.
  return {
    ok: false,
    mocked: false,
    trackingNumber: "",
    japanPostShipmentId: "",
    error: "No Japan Post API integration implemented yet — build against sandbox credentials first",
  };
}

export interface GetTrackingStatusResult {
  ok: boolean;
  mocked: boolean;
  delivered: boolean;
  events: TrackingEvent[];
  error?: string;
}

/**
 * Module 19: the lookup half of tracking, used by the scheduled sync
 * job (src/lib/services/tracking-sync.ts) to check every SHIPPED
 * shipment for updates without staff manually clicking "mark
 * delivered." Same honest-stub posture as createJapanPostShipment
 * above — this is meaningfully lower-stakes than that function (a
 * wrong tracking LOOKUP doesn't create a real, non-cancellable
 * physical label the way a wrong shipment CREATION does), but it's
 * still unimplemented without real credentials, for the same reason:
 * guessing at Japan Post's actual response format would just be wrong
 * in a different way.
 */
export async function getJapanPostTrackingStatus(trackingNumber: string): Promise<GetTrackingStatusResult> {
  if (!process.env.JAPAN_POST_API_KEY) {
    // Mock behavior: a tracking number that's been "in transit" for
    // over 5 real days (by mock-creation-time embedded in nothing —
    // since this stub has no persistent state, it just always reports
    // "in transit, not yet delivered") — enough to exercise the sync
    // job's logic and UI without ever falsely marking a real shipment
    // delivered based on fake data.
    console.log(`[japan-post:mock] tracking lookup for ${trackingNumber} -> IN_TRANSIT (mock, never auto-delivers)`);

    return {
      ok: true,
      mocked: true,
      delivered: false,
      events: [
        {
          status: "IN_TRANSIT",
          description: "Mock tracking — no real Japan Post API configured",
          location: null,
          occurred_at: new Date().toISOString(),
        },
      ],
    };
  }

  // Real API integration goes here once JAPAN_POST_API_KEY is set —
  // left unimplemented rather than guessing at Japan Post's actual
  // tracking response format.
  return {
    ok: false,
    mocked: false,
    delivered: false,
    events: [],
    error: "No Japan Post tracking API integration implemented yet — build against sandbox credentials first",
  };
}
