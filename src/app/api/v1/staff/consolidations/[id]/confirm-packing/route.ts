import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { confirmPacking } from "@/lib/services/packing";

/**
 * POST /api/v1/staff/consolidations/:id/confirm-packing
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { boxId, actualWeightKg }
 *
 * PACKING -> PACKED. Records the chosen box and the real scale
 * reading, and moves every package in the job to READY_TO_SHIP —
 * enforced inside confirm_packing itself.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.boxId || !body.actualWeightKg) {
    return apiError("boxId and actualWeightKg are required", 400, "invalid_request");
  }

  const { error } = await confirmPacking(authResult.auth.supabase, id, body.boxId, Number(body.actualWeightKg));
  if (error) return apiError(error, 400);
  return apiSuccess({ confirmed: true });
}
