import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { cancelConsolidation } from "@/lib/services/consolidation";

/**
 * POST /api/v1/consolidations/:id/cancel
 * Auth: Bearer <token>
 *
 * Only works while the job is still REQUESTED — enforced inside
 * cancel_consolidation_job itself.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await cancelConsolidation(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ cancelled: true });
}
