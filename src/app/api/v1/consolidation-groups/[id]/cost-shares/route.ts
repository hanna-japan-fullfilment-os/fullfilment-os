import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { calculateCostShares } from "@/lib/services/shared-consolidation";

/**
 * POST /api/v1/consolidation-groups/:id/cost-shares
 * Auth: Bearer <token>
 * Body: { totalShippingCostJpy: number }
 *
 * Real cost-split math from real package data (weight/volume/declared
 * value). Does not move any money — staff settle manually through
 * Module 43's wallet tools using this breakdown.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (typeof body.totalShippingCostJpy !== "number") {
    return apiError("totalShippingCostJpy is required", 400, "invalid_request");
  }

  const shares = await calculateCostShares(authResult.auth.supabase, id, body.totalShippingCostJpy);
  return apiSuccess(shares);
}
