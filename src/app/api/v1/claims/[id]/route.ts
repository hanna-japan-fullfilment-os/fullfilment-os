import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getClaimDetail } from "@/lib/services/claims";

/**
 * GET /api/v1/claims/:id
 * Auth: Bearer <token> — RLS restricts this to the claim's own
 * customer or staff.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const result = await getClaimDetail(authResult.auth.supabase, id);
  if (!result.claim) return apiError("Claim not found", 404);
  return apiSuccess(result);
}
