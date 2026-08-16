import { NextRequest } from "next/server";
import { authenticateUser } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getMyLoyaltySummary } from "@/lib/services/loyalty";

/**
 * GET /api/v1/loyalty
 * Auth: Bearer <token>
 * Module 30 — the authenticated customer's own tier, points balance,
 * and full transaction history.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateUser(request);
  if ("error" in authResult) return authResult.error;

  const summary = await getMyLoyaltySummary(authResult.auth.supabase, authResult.auth.userId);
  return apiSuccess(summary);
}
