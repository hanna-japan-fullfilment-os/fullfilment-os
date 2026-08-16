import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { listShoppingRequestsForStaff } from "@/lib/services/personal-shopping";

/**
 * GET /api/v1/staff/shopping-requests
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Every personal shopping request across all customers, with quotation
 * history — the staff queue for Module 21.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { data, error } = await listShoppingRequestsForStaff(authResult.auth.supabase);
  if (error) return apiError(error, 500);
  return apiSuccess(data);
}
