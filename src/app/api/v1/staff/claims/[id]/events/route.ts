import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { addClaimEvent } from "@/lib/services/claims";

/**
 * POST /api/v1/staff/claims/:id/events
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { action, notes? }
 *
 * Manual addition to the "actions taken" timeline — e.g. "contacted
 * seller today" — alongside the automatic CLAIM_OPENED/STATUS_CHANGED
 * entries the database logs on its own.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.action) {
    return apiError("action is required", 400, "invalid_request");
  }

  const { error } = await addClaimEvent(
    authResult.auth.supabase,
    id,
    authResult.auth.userId,
    body.action,
    body.notes
  );
  if (error) return apiError(error, 400);
  return apiSuccess({ added: true }, 201);
}
