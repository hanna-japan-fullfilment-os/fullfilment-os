import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { setMembershipTier } from "@/lib/services/loyalty";

const VALID_TIERS = ["FREE", "PLUS", "CONCIERGE"];

/**
 * PATCH /api/v1/admin/users/:id/membership
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { tier: "FREE" | "PLUS" | "CONCIERGE" }
 *
 * The database itself enforces this can't be set any other way — see
 * migration 0049's guard trigger — this endpoint is a clean interface
 * to that, not the actual security boundary.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!VALID_TIERS.includes(body.tier)) {
    return apiError(`tier must be one of: ${VALID_TIERS.join(", ")}`, 400, "invalid_request");
  }

  const { error } = await setMembershipTier(authResult.auth.supabase, id, body.tier);
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
