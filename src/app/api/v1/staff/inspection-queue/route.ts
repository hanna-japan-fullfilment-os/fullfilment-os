import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getInspectionQueue } from "@/lib/services/inspection";

/**
 * GET /api/v1/staff/inspection-queue
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Every package with a customer-requested inspection tier set.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const queue = await getInspectionQueue(authResult.auth.supabase);
  return apiSuccess(queue);
}
