import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { adjustLoyaltyPoints } from "@/lib/services/loyalty";

/**
 * POST /api/v1/admin/users/:id/loyalty-points
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { points, notes } — points can be negative for a manual deduction.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (typeof body.points !== "number" || !body.notes) {
    return apiError("points (number) and notes are required", 400, "invalid_request");
  }

  const { error } = await adjustLoyaltyPoints(
    authResult.auth.supabase,
    id,
    body.points,
    body.notes,
    authResult.auth.userId
  );

  if (error) return apiError(error, 400);
  return apiSuccess({ adjusted: true });
}
