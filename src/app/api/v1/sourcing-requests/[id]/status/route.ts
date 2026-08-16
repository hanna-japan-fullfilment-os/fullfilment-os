import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateSourcingRequestStatus } from "@/lib/services/sourcing-agent";

const VALID_STATUSES = ["ACTIVE", "PAUSED", "FULFILLED", "CANCELLED"];

/**
 * PATCH /api/v1/sourcing-requests/:id/status
 * Auth: Bearer <token>, restricted to the request's own owner via RLS.
 * Body: { status }
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!VALID_STATUSES.includes(body.status)) {
    return apiError(`status must be one of: ${VALID_STATUSES.join(", ")}`, 400, "invalid_request");
  }

  const { error } = await updateSourcingRequestStatus(authResult.auth.supabase, id, body.status);
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
