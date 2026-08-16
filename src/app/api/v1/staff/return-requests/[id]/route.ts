import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { updateReturnRequest } from "@/lib/services/returns-inside-japan";

/**
 * PATCH /api/v1/staff/return-requests/:id
 * Auth: Bearer <token>, staff only.
 * Body: partial UpdateReturnRequestInput
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  const { error } = await updateReturnRequest(authResult.auth.supabase, id, body);
  if (error) return apiError(error, 400);
  return apiSuccess({ updated: true });
}
