import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { inviteMember } from "@/lib/services/shared-consolidation";

/**
 * POST /api/v1/consolidation-groups/:id/members
 * Auth: Bearer <token> — RLS restricts this to the group's own admin.
 * Body: { customerId: string }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.customerId) return apiError("customerId is required", 400, "invalid_request");

  const { error } = await inviteMember(authResult.auth.supabase, id, body.customerId, authResult.auth.userId);
  if (error) return apiError(error, 400);
  return apiSuccess({ invited: true }, 201);
}
