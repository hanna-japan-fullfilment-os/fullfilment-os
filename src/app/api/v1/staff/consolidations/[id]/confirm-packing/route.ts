import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { confirmPacking } from "@/lib/services/packing";

/**
 * POST /api/v1/staff/consolidations/:id/confirm-packing
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { boxes: [{ boxId, actualWeightKg }, ...] }
 *
 * PACKING -> PACKED. Accepts one or more boxes (Module 20: multi-box
 * shipments) — records each in job_boxes, and moves every package in
 * the job to READY_TO_SHIP. Enforced inside confirm_packing itself.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!Array.isArray(body.boxes) || body.boxes.length === 0) {
    return apiError("boxes must be a non-empty array of { boxId, actualWeightKg }", 400, "invalid_request");
  }

  const { error } = await confirmPacking(authResult.auth.supabase, id, body.boxes);
  if (error) return apiError(error, 400);
  return apiSuccess({ confirmed: true });
}
