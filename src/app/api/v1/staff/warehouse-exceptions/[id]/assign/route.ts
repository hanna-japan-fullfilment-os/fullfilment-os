import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assignOwner } from "@/lib/services/warehouse-exceptions";

/** POST /api/v1/staff/warehouse-exceptions/:id/assign — staff only. Body: { ownerId }. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.ownerId) return apiError("ownerId is required", 400, "invalid_request");

  const { error } = await assignOwner(authResult.auth.supabase, id, body.ownerId);
  if (error) return apiError(error, 400);
  return apiSuccess({ assigned: true });
}
