import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { cancelShoppingRequest } from "@/lib/services/personal-shopping";

/**
 * POST /api/v1/shopping-requests/:id/cancel
 * Auth: Bearer <token>
 *
 * Only works while the request is still REQUESTED or QUOTED — enforced
 * by RLS, not just this endpoint. Can't cancel your way out of an
 * already-paid purchase.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await cancelShoppingRequest(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ cancelled: true });
}
