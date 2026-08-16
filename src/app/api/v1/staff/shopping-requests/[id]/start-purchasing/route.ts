import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { markRequestPurchasing } from "@/lib/services/personal-shopping";

/**
 * POST /api/v1/staff/shopping-requests/:id/start-purchasing
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * APPROVED -> PURCHASING. Signals staff have started actually buying
 * the item — a distinct step from the customer's payment, since
 * approval/payment and staff execution don't happen at the same
 * moment in a personal-shopping workflow.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await markRequestPurchasing(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ started: true });
}
