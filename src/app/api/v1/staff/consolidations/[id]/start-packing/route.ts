import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { startPacking } from "@/lib/services/packing";

/**
 * POST /api/v1/staff/consolidations/:id/start-packing
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 *
 * REQUESTED -> PACKING. Only works from REQUESTED, enforced inside
 * start_packing itself.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const { error } = await startPacking(authResult.auth.supabase, id);
  if (error) return apiError(error, 400);
  return apiSuccess({ started: true });
}
