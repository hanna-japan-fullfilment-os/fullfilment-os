import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listShipmentsForCustomer, createShipment } from "@/lib/services/shipments";
import type { CustomsPurpose, ShippingCarrier } from "@/lib/types";

/**
 * GET /api/v1/shipments
 * Auth: Bearer <token>
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listShipmentsForCustomer(authResult.auth.supabase, authResult.auth.userId);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}

/**
 * POST /api/v1/shipments
 * Auth: Bearer <token>
 * Body: { jobId, carrier, customsPurpose? }
 *
 * carrier must be one of JAPAN_POST_EMS, JAPAN_POST_SURFACE, DHL, FEDEX
 * — see GET /api/v1/shipping/rates for which ones are actually
 * available for a given destination/weight before calling this.
 *
 * The price is looked up fresh from shipping_rates inside
 * create_shipment_draft itself, using the job's real packed weight —
 * never trusted from this request body, regardless of caller.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!body.jobId || !body.carrier) {
    return apiError("jobId and carrier are required", 400, "invalid_request");
  }

  const { data, error } = await createShipment(
    authResult.auth.supabase,
    body.jobId,
    body.carrier as ShippingCarrier,
    (body.customsPurpose as CustomsPurpose) || "SALE_OF_GOODS"
  );

  if (error) return apiError(error, 400);
  return apiSuccess({ shipmentId: data }, 201);
}
