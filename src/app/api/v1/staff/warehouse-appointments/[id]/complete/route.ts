import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { completeAppointment } from "@/lib/services/warehouse-appointments";

/**
 * POST /api/v1/staff/warehouse-appointments/:id/complete
 * staff only — enforced inside the database function too, not just
 * here.
 * Body: { identityVerificationMethod }
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();
  if (!body.identityVerificationMethod) return apiError("identityVerificationMethod is required", 400, "invalid_request");

  const { error } = await completeAppointment(authResult.auth.supabase, id, body.identityVerificationMethod);
  if (error) return apiError(error, 400);
  return apiSuccess({ completed: true });
}
