import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listUsers } from "@/lib/services/users";

/**
 * GET /api/v1/admin/users
 * Auth: Bearer <token>, staff (WAREHOUSE gets the same visibility as
 * ADMIN here, matching the "profiles: staff read all" RLS policy —
 * only role changes are ADMIN-only, see the [id] route)
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listUsers(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}
