import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiSuccess } from "@/lib/api/response";
import { selectBoxForJob } from "@/lib/services/packing";

/**
 * GET /api/v1/staff/consolidations/:id/box-suggestion
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * The Module 9 packing algorithm's suggestion — smallest active box
 * that fits the job's total weight/volume, with a padded volume budget.
 * Advisory only; staff can override when actually confirming packing.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const suggestion = await selectBoxForJob(authResult.auth.supabase, id);
  return apiSuccess(suggestion);
}
