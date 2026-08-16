import { NextRequest } from "next/server";
import { authenticateStaff } from "@/lib/api/auth";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getSellerAssessment } from "@/lib/services/seller-risk";

/** GET /api/v1/staff/seller-risk/:id — Auth: Bearer <token>, staff */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await authenticateStaff(request);
  if ("error" in authResult) return authResult.error;

  const { id } = await params;
  const assessment = await getSellerAssessment(authResult.auth.supabase, id);
  if (!assessment) return apiError("Assessment not found", 404);
  return apiSuccess(assessment);
}
