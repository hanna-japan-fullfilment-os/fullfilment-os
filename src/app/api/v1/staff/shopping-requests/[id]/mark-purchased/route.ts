import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { markRequestPurchased } from "@/lib/services/personal-shopping";

/**
 * POST /api/v1/staff/shopping-requests/:id/mark-purchased
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { trackingNumber, merchant, declaredValueJpy }
 *
 * PURCHASING -> PURCHASED, and creates a real EXPECTED package
 * (source = PERSONAL_SHOPPING) linked back to this request — from here
 * the item follows the exact same package lifecycle as anything else
 * (Module 3 onward): receiving, inspection, consolidation, shipping.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.trackingNumber || !body.merchant || body.declaredValueJpy === undefined) {
    return apiError("trackingNumber, merchant, and declaredValueJpy are required", 400, "invalid_request");
  }

  const { data, error } = await markRequestPurchased(
    authResult.auth.supabase,
    id,
    body.trackingNumber,
    body.merchant,
    body.declaredValueJpy
  );

  if (error) return apiError(error, 400);
  return apiSuccess({ packageId: data }, 201);
}
