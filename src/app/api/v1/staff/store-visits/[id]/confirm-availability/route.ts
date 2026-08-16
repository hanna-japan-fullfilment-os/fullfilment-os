import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { confirmAvailability } from "@/lib/services/store-visit-concierge";

/** POST /api/v1/staff/store-visits/:id/confirm-availability — staff only, enforced server-side too. Body: { serviceFeeJpy }. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (typeof body.serviceFeeJpy !== "number") return apiError("serviceFeeJpy is required", 400, "invalid_request");

  const { error } = await confirmAvailability(authResult.auth.supabase, id, body.serviceFeeJpy);
  if (error) return apiError(error, 400);
  return apiSuccess({ confirmed: true });
}
