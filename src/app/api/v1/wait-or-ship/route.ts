import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getWaitOrShipRecommendation } from "@/lib/services/wait-or-ship";

/**
 * GET /api/v1/wait-or-ship
 * Auth: Bearer <token>
 *
 * Module 36 — Section 17's "wait or ship?" decision engine. No body
 * needed — automatically evaluates the authenticated customer's own
 * STORED packages against any pending (approved/purchasing) requests.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const result = await getWaitOrShipRecommendation(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(result);
}
