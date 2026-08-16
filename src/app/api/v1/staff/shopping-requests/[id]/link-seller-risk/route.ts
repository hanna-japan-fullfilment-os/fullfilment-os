import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { linkAssessmentToRequest } from "@/lib/services/seller-risk";

/**
 * POST /api/v1/staff/shopping-requests/:id/link-seller-risk
 * Auth: Bearer <token>, WAREHOUSE or ADMIN only
 * Body: { assessmentId }
 *
 * Links a seller-risk assessment to a specific request — this is what
 * makes the assessment visible to that request's customer (see
 * migration 0042's customer read policy on seller_risk_assessments).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const body = await request.json();

  if (!body.assessmentId) {
    return apiError("assessmentId is required", 400, "invalid_request");
  }

  const { error } = await linkAssessmentToRequest(authResult.auth.supabase, id, body.assessmentId);
  if (error) return apiError(error, 400);
  return apiSuccess({ linked: true });
}
