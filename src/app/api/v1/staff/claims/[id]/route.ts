import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateClaim } from "@/lib/services/claims";

/**
 * PATCH /api/v1/staff/claims/:id
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { status?, deadline?, feeJpy?, refundAmountJpy?, refundStatus?, resolutionNotes?, assignedTo? }
 *
 * Status changes and resolved_at are logged/set automatically by
 * database triggers — see migration 0045.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await updateClaim(authResult.auth.supabase, id, {
    status: body.status,
    deadline: body.deadline,
    feeJpy: body.feeJpy,
    refundAmountJpy: body.refundAmountJpy,
    refundStatus: body.refundStatus,
    resolutionNotes: body.resolutionNotes,
    assignedTo: body.assignedTo,
  });

  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
