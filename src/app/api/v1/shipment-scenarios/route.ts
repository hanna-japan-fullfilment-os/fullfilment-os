import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getShipmentScenarios } from "@/lib/services/shipment-scenario-builder";

/**
 * POST /api/v1/shipment-scenarios
 * Auth: Bearer <token>
 * Body: { packageIds: string[] }
 *
 * Module 40 — Section 21. Three structurally different shipment
 * plans, not carrier/price variations on the same box (that's Module
 * 22). Scenario B/C may come back null if the selection doesn't
 * actually support that split — see the README for why that's
 * deliberate, not a bug.
 */
export async function POST(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const body = await request.json();
  if (!Array.isArray(body.packageIds) || body.packageIds.length === 0) {
    return apiError("packageIds is required", 400, "invalid_request");
  }

  const result = await getShipmentScenarios(authResult.auth.supabase, authResult.auth.userId, body.packageIds);
  return apiSuccess(result);
}
