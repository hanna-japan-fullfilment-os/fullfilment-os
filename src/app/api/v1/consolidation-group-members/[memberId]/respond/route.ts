import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { respondToInvite } from "@/lib/services/shared-consolidation";

/**
 * POST /api/v1/consolidation-group-members/:memberId/respond
 * Auth: Bearer <token> — RLS restricts this to the invitee's own membership row.
 * Body: { accept: boolean }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { memberId } = await params;
  const body = await request.json();

  const { error } = await respondToInvite(authResult.auth.supabase, memberId, Boolean(body.accept));
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
