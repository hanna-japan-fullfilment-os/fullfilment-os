import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getConsolidationRecommendations } from "@/lib/services/smart-consolidation";

/**
 * POST /api/v1/consolidations/recommendations
 * Auth: Bearer <token>
 * Body: { packageIds: string[] }
 *
 * Module 22 — Smart Consolidation. Given a candidate set of STORED
 * packages, returns three scenarios (cheapest/safest/fastest) with
 * real estimated pricing, packaging advice, and a savings comparison
 * against shipping everything separately. Advisory only — does not
 * create a consolidation job or lock in a price. The real price is
 * always whatever create_shipment_draft computes at actual shipment
 * creation time (POST /api/v1/shipments).
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!Array.isArray(body.packageIds) || body.packageIds.length === 0) {
    return apiError("packageIds must be a non-empty array", 400, "invalid_request");
  }

  const result = await getConsolidationRecommendations(
    authResult.auth.supabase,
    authResult.auth.userId,
    body.packageIds
  );

  if (result.error) return apiError(result.error, 400);
  return apiSuccess(result);
}
