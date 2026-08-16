import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { submitPurchaseOrder } from "@/lib/services/b2b-accounts";

/**
 * POST /api/v1/purchase-orders/:id/submit
 * Auth: Bearer <token>
 *
 * Applies the real approval-limit rule: auto-approves if the
 * submitter's own limit covers the total, otherwise escalates to
 * PENDING_APPROVAL.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await submitPurchaseOrder(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ submitted: true });
}
