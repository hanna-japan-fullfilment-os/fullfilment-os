import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { getAnalyticsSummary } from "@/lib/services/analytics";

/**
 * GET /api/v1/admin/analytics
 * Auth: Bearer <token>, staff
 *
 * Customer/staff counts, package/shipment breakdowns by status, and
 * revenue totals — real aggregate queries, the same ones
 * /admin/analytics renders. This replaced a permanently-empty
 * placeholder page that had existed since Module 1.
 */
export async function GET(request: NextRequest) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const summary = await getAnalyticsSummary(authResult.auth.supabase);
  return apiSuccess(summary);
}
