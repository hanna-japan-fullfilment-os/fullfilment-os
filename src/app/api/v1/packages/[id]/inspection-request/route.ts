import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { requestInspectionTier } from "@/lib/services/inspection";

const VALID_TIERS = ["FREE", "DETAILED", "PREMIUM_VIDEO"];

/**
 * POST /api/v1/packages/:id/inspection-request
 * Auth: Bearer <token>
 * Body: { tier: "FREE" | "DETAILED" | "PREMIUM_VIDEO" }
 *
 * Module 24 — Section 4's tiered inspection services. RLS on
 * `packages` already restricts this to the customer's own package;
 * no additional ownership check needed here.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!VALID_TIERS.includes(body.tier)) {
    return apiError(`tier must be one of: ${VALID_TIERS.join(", ")}`, 400, "invalid_request");
  }

  const { error } = await requestInspectionTier(authResult.auth.supabase, id, body.tier);
  if (error) return apiError(error, 400);
  return apiSuccess({ requested: true });
}
