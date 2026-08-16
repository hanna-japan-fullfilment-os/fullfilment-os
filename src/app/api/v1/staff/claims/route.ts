import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listClaimsForStaff } from "@/lib/services/claims";

/**
 * GET /api/v1/staff/claims
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listClaimsForStaff(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}
