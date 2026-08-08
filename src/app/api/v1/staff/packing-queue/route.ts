import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getPackingQueue } from "@/lib/services/packing";

/**
 * GET /api/v1/staff/packing-queue
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * Consolidation jobs currently REQUESTED or PACKING, oldest first.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const queue = await getPackingQueue(authResult.auth.supabase);
  return apiSuccess(queue);
}
